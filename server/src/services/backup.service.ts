import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as fspath from 'node:path';
import { prisma } from '../lib/prisma.js';
import { BackupStatus, BackupType } from '@prisma/client';

export type BackupResult =
  | { ok: true; status: number; data?: unknown; message?: string }
  | { ok: false; status: number; error: string };

const PG_DUMP = 'pg_dump';
const PG_RESTORE = 'pg_restore';

// Prisma-/Neon-pooler-specific query params that libpq (pg_dump/pg_restore) rejects.
const NON_LIBPQ_PARAMS = new Set(['pool_timeout', 'connection_limit', 'pgbouncer', 'channel_binding']);

function dbUrl(): string {
  const raw = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';
  try {
    const url = new URL(raw);
    for (const key of [...url.searchParams.keys()]) {
      if (NON_LIBPQ_PARAMS.has(key)) url.searchParams.delete(key);
    }
    return url.toString();
  } catch {
    return raw;
  }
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

function sha256(data: Buffer): string {
  return createHash('sha256').update(data).digest('hex');
}

function toJson(records: Array<{ fileSize: bigint | number; [k: string]: unknown }>) {
  return records.map((r) => ({ ...r, fileSize: Number(r.fileSize) }));
}

// ---------------------------------------------------------------------------
// Neon S3-compatible object storage (optional — falls back to local dir)
// ---------------------------------------------------------------------------

export interface BackupStorage {
  upload(key: string, body: Buffer, contentType?: string): Promise<unknown>;
  download(key: string): Promise<Buffer>;
}

export function storageKey(filename: string): string {
  return `backups/${filename}`;
}

export function isObjectStorageConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.AWS_ENDPOINT_URL_S3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_S3_BUCKET);
}

async function createNeonStorage(): Promise<BackupStorage> {
  const { S3Client, PutObjectCommand, GetObjectCommand } = await import('@aws-sdk/client-s3');
  const bucket = process.env.AWS_S3_BUCKET as string;
  const s3 = new S3Client({ forcePathStyle: true });
  return {
    upload: async (key, body, contentType = 'application/octet-stream') => {
      await s3.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: body, ContentType: contentType }));
    },
    download: async (key) => {
      const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return Buffer.from((await res.Body?.transformToByteArray()) ?? new Uint8Array(0));
    },
  };
}

// Test seam: overrides the storage resolver when explicitly set.
let overriddenStorage: BackupStorage | null | undefined;
export function __setStorageForTests(storage: BackupStorage | null | undefined): void {
  overriddenStorage = storage;
}

async function resolveStorage(): Promise<BackupStorage | null> {
  if (overriddenStorage !== undefined) return overriddenStorage;
  if (!isObjectStorageConfigured()) return null;
  return createNeonStorage();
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
    const data = await fs.readFile(filePath);
    const checksum = sha256(data);

    const storage = await resolveStorage();
    if (storage) {
      await storage.upload(storageKey(filename), data, 'application/octet-stream');
    }

    const record = await prisma.backupRecord.create({
      data: {
        filename,
        checksum,
        fileSize: BigInt(data.length),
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

  let filePresent = true;
  try {
    await fs.access(filePath);
  } catch {
    filePresent = false;
  }

  if (!filePresent) {
    const storage = await resolveStorage();
    if (!storage) {
      return { ok: false, status: 400, error: 'Backup file is missing from storage' };
    }
    try {
      const bytes = await storage.download(storageKey(record.filename));
      await fs.mkdir(fspath.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, bytes);
    } catch {
      return { ok: false, status: 503, error: 'Backup object unavailable in object storage' };
    }
  }

  const checksum = sha256(await fs.readFile(filePath));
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