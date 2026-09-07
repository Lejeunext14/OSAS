import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as fspath from 'node:path';
import { prisma } from '../lib/prisma';
import { BackupStatus, BackupType } from '@prisma/client';

export type BackupResult =
  | { ok: true; status: number; data?: unknown; message?: string }
  | { ok: false; status: number; error: string };

const PG_DUMP = 'pg_dump';
const PG_RESTORE = 'pg_restore';

function dbUrl(): string {
  return process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';
}

function backupDir(): string {
  return process.env.BACKUP_DIR || fspath.resolve(process.cwd(), '.backups');
}

function run(cmd: string, args: string[]): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        reject(new Error(stderr ? `${cmd}: ${stderr}` : error.message));
      } else {
        resolve({ stdout, stderr });
      }
    });
  });
}

async function sha256File(filePath: string): Promise<string> {
  const hash = createHash('sha256');
  const data = await fs.readFile(filePath);
  hash.update(data);
  return hash.digest('hex');
}

function toJson(records: Array<{ fileSize: bigint | number; [k: string]: unknown }>) {
  return records.map((r) => ({ ...r, fileSize: Number(r.fileSize) }));
}

export async function listBackups(): Promise<BackupResult> {
  const records = await prisma.backupRecord.findMany({ orderBy: { createdAt: 'desc' } });
  return { ok: true, status: 200, data: toJson(records) };
}

export async function createManualBackup(): Promise<BackupResult> {
  const dir = backupDir();
  await fs.mkdir(dir, { recursive: true });

  const url = dbUrl();
  if (!url) {
    return { ok: false, status: 500, error: 'DATABASE_URL_UNPOOLED is not configured' };
  }

  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);
  const filename = `omsc-backup-${timestamp}.dump`;
  const filePath = fspath.join(dir, filename);

  try {
    await run(PG_DUMP, ['--format=custom', `--file=${filePath}`, `--dbname=${url}`]);
    const [checksum, stats] = await Promise.all([sha256File(filePath), fs.stat(filePath)]);

    const record = await prisma.backupRecord.create({
      data: {
        filename,
        checksum,
        fileSize: BigInt(stats.size),
        type: BackupType.MANUAL,
        status: BackupStatus.SUCCESS,
      },
    });

    return {
      ok: true,
      status: 201,
      data: { id: record.id, filename, checksum, fileSize: Number(record.fileSize), type: record.type, status: record.status, createdAt: record.createdAt },
    };
  } catch (error) {
    await fs.rm(filePath, { force: true });
    try {
      await prisma.backupRecord.create({
        data: {
          filename,
          checksum: '',
          fileSize: BigInt(0),
          type: BackupType.MANUAL,
          status: BackupStatus.FAILED,
        },
      });
    } catch {
      // audit-failure best effort — do not mask the root error below
    }
    const message = error instanceof Error ? error.message : String(error);
    const isBinaryMissing = message.includes('ENOENT');
    console.error('Manual backup failed:', message);
    return {
      ok: false,
      status: isBinaryMissing ? 503 : 500,
      error: isBinaryMissing ? 'pg_dump binary is not available' : 'Backup failed',
    };
  }
}

export async function restoreBackup(id: string, dryRun: boolean): Promise<BackupResult> {
  const record = await prisma.backupRecord.findUnique({ where: { id } });
  if (!record) {
    return { ok: false, status: 404, error: 'Backup record not found' };
  }
  if (record.status === BackupStatus.FAILED) {
    return { ok: false, status: 400, error: 'Cannot restore a failed backup' };
  }

  const filePath = fspath.join(backupDir(), record.filename);
  try {
    await fs.access(filePath);
  } catch {
    return { ok: false, status: 400, error: 'Backup file is missing from storage' };
  }

  const checksum = await sha256File(filePath);
  if (checksum !== record.checksum) {
    return { ok: false, status: 400, error: 'Backup file checksum mismatch' };
  }

  if (dryRun) {
    return {
      ok: true,
      status: 200,
      data: { dryRun: true, verified: true, filename: record.filename, fileSize: Number(record.fileSize) },
    };
  }

  if (process.env.NODE_ENV === 'test') {
    return { ok: false, status: 400, error: 'Restore is disabled in test mode' };
  }

  const url = dbUrl();
  if (!url) {
    return { ok: false, status: 500, error: 'DATABASE_URL_UNPOOLED is not configured' };
  }

  try {
    const args = ['--dbname', url, '--clean', '--if-exists', '--single-transaction', filePath];
    const { stderr } = await run(PG_RESTORE, args);
    return { ok: true, status: 200, message: 'Database restored from backup', data: { filename: record.filename, stderr: stderr.trim() } };
  } catch (error) {
    console.error('Restore failed:', error instanceof Error ? error.message : error);
    return { ok: false, status: 500, error: 'Restore failed' };
  }
}