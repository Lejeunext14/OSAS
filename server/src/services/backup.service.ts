import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as os from 'node:os';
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

function isServerlessEnv(): boolean {
  return Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
}

function backupDir(): string {
  if (process.env.BACKUP_DIR) return process.env.BACKUP_DIR;
  if (isServerlessEnv()) return fspath.join(os.tmpdir(), 'osas-backups');
  return fspath.resolve(process.cwd(), '.backups');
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
  delete?(key: string): Promise<unknown>;
}

export function storageKey(filename: string): string {
  return `backups/${filename}`;
}

export function isObjectStorageConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.AWS_ENDPOINT_URL_S3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_S3_BUCKET);
}

async function createNeonStorage(): Promise<BackupStorage> {
  const { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } = await import('@aws-sdk/client-s3');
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
    delete: async (key) => {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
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

async function exportLogicalSnapshot(): Promise<Buffer> {
  const [
    users,
    notifications,
    passwordResetRequests,
    profiles,
    organizations,
    orgMemberships,
    academicTerms,
    requirementDefinitions,
    studentRequirements,
    calendarEvents,
    auditLogs,
    cspViolations,
    backupRecords,
    backupSchedules,
    archiveDocuments,
    importBatches,
    studentViolations,
    eventAttendances,
    enrollmentRecords,
    studentGuidelines,
  ] = await Promise.all([
    prisma.user.findMany(),
    prisma.notification.findMany(),
    prisma.passwordResetRequest.findMany(),
    prisma.profile.findMany(),
    prisma.organization.findMany(),
    prisma.orgMembership.findMany(),
    prisma.academicTerm.findMany(),
    prisma.requirementDefinition.findMany(),
    prisma.studentRequirement.findMany(),
    prisma.calendarEvent.findMany(),
    prisma.auditLog.findMany(),
    prisma.cspViolation.findMany(),
    prisma.backupRecord.findMany(),
    prisma.backupSchedule.findMany(),
    prisma.archiveDocument.findMany(),
    prisma.importBatch.findMany(),
    prisma.studentViolation.findMany(),
    prisma.eventAttendance.findMany(),
    prisma.enrollmentRecord.findMany(),
    prisma.studentGuideline.findMany(),
  ]);

  const payload = {
    format: 'osas-json-v1',
    createdAt: new Date().toISOString(),
    tables: {
      users,
      notifications,
      passwordResetRequests,
      profiles,
      organizations,
      orgMemberships,
      academicTerms,
      requirementDefinitions,
      studentRequirements,
      calendarEvents,
      auditLogs,
      cspViolations,
      backupRecords,
      backupSchedules,
      archiveDocuments,
      importBatches,
      studentViolations,
      eventAttendances,
      enrollmentRecords,
      studentGuidelines,
    },
  };

  const json = JSON.stringify(payload, (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
  return Buffer.from(json, 'utf8');
}

export async function createBackup(type: BackupType = BackupType.MANUAL): Promise<BackupResult> {
  const dir = backupDir();
  const timestamp = new Date()
    .toISOString()
    .replace(/[:.]/g, '-')
    .slice(0, 19);
  const prefix = type === BackupType.AUTO ? 'omsc-backup-auto' : 'omsc-backup';

  let filename = `${prefix}-${timestamp}.dump`;
  let filePath = fspath.join(dir, filename);

  try {
    await fs.mkdir(dir, { recursive: true });

    let data: Buffer;
    let contentType = 'application/octet-stream';
    const url = dbUrl();
    const forceLogical = isServerlessEnv() || !url;

    if (forceLogical) {
      filename = `${prefix}-${timestamp}.json`;
      filePath = fspath.join(dir, filename);
      data = await exportLogicalSnapshot();
      await fs.writeFile(filePath, data);
      contentType = 'application/json';
    } else {
      try {
        await run(PG_DUMP, ['--format=custom', `--file=${filePath}`, `--dbname=${url}`]);
        data = await fs.readFile(filePath);
      } catch (dumpErr) {
        const dumpMsg = dumpErr instanceof Error ? dumpErr.message : String(dumpErr);
        if (!dumpMsg.includes('ENOENT')) {
          throw dumpErr;
        }
        // Fallback when pg_dump binary is absent in the runtime environment.
        await fs.rm(filePath, { force: true });
        filename = `${prefix}-${timestamp}.json`;
        filePath = fspath.join(dir, filename);
        data = await exportLogicalSnapshot();
        await fs.writeFile(filePath, data);
        contentType = 'application/json';
      }
    }

    const checksum = sha256(data);

    const storage = await resolveStorage();
    if (storage) {
      await storage.upload(storageKey(filename), data, contentType);
    }

    const record = await prisma.backupRecord.create({
      data: {
        filename,
        checksum,
        fileSize: BigInt(data.length),
        type,
        status: BackupStatus.SUCCESS,
      },
    });

    return {
      ok: true,
      status: 201,
      data: { id: record.id, filename, checksum, fileSize: Number(record.fileSize), type: record.type, status: record.status, createdAt: record.createdAt },
    };
  } catch (error) {
    await fs.rm(filePath, { force: true }).catch(() => undefined);
    try {
      await prisma.backupRecord.create({
        data: {
          filename,
          checksum: '',
          fileSize: BigInt(0),
          type,
          status: BackupStatus.FAILED,
        },
      });
    } catch {
      // audit-failure best effort — do not mask the root error below
    }
    const message = error instanceof Error ? error.message : String(error);
    const isBinaryMissing = message.includes('ENOENT');
    console.error(`${type} backup failed:`, message);
    return {
      ok: false,
      status: isBinaryMissing ? 503 : 500,
      error: isBinaryMissing ? 'pg_dump binary is not available' : 'Backup failed',
    };
  }
}

export async function createManualBackup(): Promise<BackupResult> {
  return createBackup(BackupType.MANUAL);
}

export async function createAutoBackup(): Promise<BackupResult> {
  return createBackup(BackupType.AUTO);
}

// ---------------------------------------------------------------------------
// Schedule & Retention Management
// ---------------------------------------------------------------------------

export function normalizeFrequency(freq?: string): 'DAILY' | 'WEEKLY' | 'MONTHLY' {
  const upper = (freq || '').toUpperCase();
  if (upper.includes('WEEK')) return 'WEEKLY';
  if (upper.includes('MONTH')) return 'MONTHLY';
  return 'DAILY';
}

export function normalizeCleanupRule(rule?: string): 'keep_30' | 'keep_90' | 'permanent' {
  const lower = (rule || '').toLowerCase();
  if (lower.includes('90')) return 'keep_90';
  if (lower.includes('perm')) return 'permanent';
  return 'keep_30';
}

export function computeNextRun(frequency: string, fromDate = new Date()): Date {
  const norm = normalizeFrequency(frequency);
  const next = new Date(fromDate);
  next.setSeconds(0, 0);

  if (norm === 'DAILY') {
    next.setHours(4, 0, 0, 0);
    if (next <= fromDate) {
      next.setDate(next.getDate() + 1);
    }
  } else if (norm === 'WEEKLY') {
    next.setHours(4, 0, 0, 0);
    const day = next.getDay();
    const daysUntilSunday = (7 - day) % 7;
    if (daysUntilSunday === 0 && next <= fromDate) {
      next.setDate(next.getDate() + 7);
    } else {
      next.setDate(next.getDate() + (daysUntilSunday === 0 ? 0 : daysUntilSunday));
      if (next <= fromDate) {
        next.setDate(next.getDate() + 7);
      }
    }
  } else if (norm === 'MONTHLY') {
    next.setDate(1);
    next.setHours(4, 0, 0, 0);
    if (next <= fromDate) {
      next.setMonth(next.getMonth() + 1);
    }
  }
  return next;
}

export async function enforceRetentionPolicy(cleanupRule: string): Promise<{ deletedCount: number }> {
  const rule = normalizeCleanupRule(cleanupRule);
  let keepCount: number | null = null;
  if (rule === 'keep_30') keepCount = 30;
  else if (rule === 'keep_90') keepCount = 90;
  else if (rule === 'permanent') return { deletedCount: 0 };

  if (keepCount === null) return { deletedCount: 0 };

  const successful = await prisma.backupRecord.findMany({
    where: { status: BackupStatus.SUCCESS },
    orderBy: { createdAt: 'desc' },
  });

  if (successful.length <= keepCount) {
    return { deletedCount: 0 };
  }

  const toDelete = successful.slice(keepCount);
  const storage = await resolveStorage();
  const dir = backupDir();

  for (const b of toDelete) {
    try {
      await fs.rm(fspath.join(dir, b.filename), { force: true });
    } catch {
      // ignore
    }
    if (storage && typeof storage.delete === 'function') {
      try {
        await storage.delete(storageKey(b.filename));
      } catch {
        // ignore
      }
    }
    try {
      await prisma.backupRecord.delete({ where: { id: b.id } });
    } catch {
      // ignore
    }
  }

  return { deletedCount: toDelete.length };
}

export async function getBackupSchedule(): Promise<{
  id: string;
  enabled: boolean;
  frequency: string;
  cleanupRule: string;
  lastRunAt: Date | null;
  nextRunAt: Date | null;
  updatedAt: Date;
}> {
  let schedule = await prisma.backupSchedule.findUnique({ where: { id: 'default' } });
  if (!schedule) {
    const nextRun = computeNextRun('DAILY');
    schedule = await prisma.backupSchedule.create({
      data: {
        id: 'default',
        enabled: true,
        frequency: 'DAILY',
        cleanupRule: 'keep_30',
        nextRunAt: nextRun,
      },
    });
  }
  return schedule;
}

export async function updateBackupSchedule(params: {
  enabled?: boolean;
  frequency?: string;
  cleanupRule?: string;
}): Promise<BackupResult> {
  const current = await getBackupSchedule();
  const freq = params.frequency !== undefined ? normalizeFrequency(params.frequency) : current.frequency;
  const rule = params.cleanupRule !== undefined ? normalizeCleanupRule(params.cleanupRule) : current.cleanupRule;
  const enabled = params.enabled !== undefined ? Boolean(params.enabled) : current.enabled;

  const nextRun = enabled ? computeNextRun(freq) : null;

  const updated = await prisma.backupSchedule.update({
    where: { id: 'default' },
    data: {
      enabled,
      frequency: freq,
      cleanupRule: rule,
      nextRunAt: nextRun,
    },
  });

  try {
    await enforceRetentionPolicy(rule);
  } catch (err) {
    console.warn('Retention check on schedule update failed:', err);
  }

  return { ok: true, status: 200, data: updated };
}

export async function runScheduledBackupJob(): Promise<BackupResult> {
  const schedule = await getBackupSchedule();
  if (!schedule.enabled) {
    return { ok: false, status: 400, error: 'Scheduled backups are currently disabled' };
  }

  const result = await createBackup(BackupType.AUTO);
  if (!result.ok) {
    return result;
  }

  let deletedCount = 0;
  try {
    const ret = await enforceRetentionPolicy(schedule.cleanupRule);
    deletedCount = ret.deletedCount;
  } catch (err) {
    console.warn('Retention enforcement error after auto backup:', err);
  }

  const now = new Date();
  const nextRun = computeNextRun(schedule.frequency, now);

  await prisma.backupSchedule.update({
    where: { id: 'default' },
    data: {
      lastRunAt: now,
      nextRunAt: nextRun,
    },
  });

  return {
    ok: true,
    status: 201,
    data: {
      ...(typeof result.data === 'object' && result.data !== null ? result.data : {}),
      retentionPruned: deletedCount,
      nextRunAt: nextRun,
    },
  };
}

export async function checkAndRunDueBackup(): Promise<{ executed: boolean; reason?: string }> {
  try {
    const schedule = await getBackupSchedule();
    if (!schedule.enabled) {
      return { executed: false, reason: 'disabled' };
    }

    const now = new Date();
    if (!schedule.nextRunAt || schedule.nextRunAt <= now) {
      console.log(`⏰ Scheduled backup due. Running automated snapshot...`);
      const res = await runScheduledBackupJob();
      return { executed: res.ok, reason: res.ok ? 'completed' : 'failed' };
    }
    return { executed: false, reason: 'not_due' };
  } catch (err) {
    console.error('Check and run due backup error:', err);
    return { executed: false, reason: 'error' };
  }
}

let schedulerTimer: NodeJS.Timeout | null = null;
export function initBackupScheduler(intervalMs = 60_000): void {
  if (schedulerTimer) return;
  checkAndRunDueBackup().catch((e) => console.error('Initial backup check error:', e));

  schedulerTimer = setInterval(() => {
    checkAndRunDueBackup().catch((e) => console.error('Interval backup check error:', e));
  }, intervalMs);

  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}

export function stopBackupScheduler(): void {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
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

  if (record.filename.endsWith('.json')) {
    return {
      ok: false,
      status: 400,
      error: 'Logical JSON snapshots cannot be restored directly via pg_restore; use a .dump archive or restore via database CLI',
    };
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
    const message = error instanceof Error ? error.message : String(error);
    console.error('Restore failed:', message);
    if (message.includes('ENOENT')) {
      return { ok: false, status: 503, error: 'pg_restore binary is not available in this environment' };
    }
    return { ok: false, status: 500, error: 'Restore failed' };
  }
}