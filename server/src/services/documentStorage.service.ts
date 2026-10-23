import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import * as fspath from 'node:path';

export interface DocumentStorage {
  upload(key: string, body: Buffer, contentType?: string): Promise<{ url: string }>;
  download(key: string): Promise<Buffer>;
}

export interface StoredDocument {
  url: string;
  fileName: string;
  storage: 's3' | 'local';
}

const S3_BUCKET = process.env.AWS_S3_BUCKET || '';
const S3_ENDPOINT = (process.env.AWS_ENDPOINT_URL_S3 || '').replace(/\/$/, '');

export function isDocStorageConfigured(env: NodeJS.ProcessEnv = process.env): boolean {
  return Boolean(env.AWS_ENDPOINT_URL_S3 && env.AWS_ACCESS_KEY_ID && env.AWS_SECRET_ACCESS_KEY && env.AWS_S3_BUCKET);
}

async function createS3Storage(): Promise<DocumentStorage> {
  const { S3Client, PutObjectCommand, GetObjectCommand } = await import('@aws-sdk/client-s3');
  const s3 = new S3Client({ forcePathStyle: true });
  return {
    upload: async (key, body, contentType = 'application/octet-stream') => {
      await s3.send(new PutObjectCommand({ Bucket: S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
      return { url: `${S3_ENDPOINT}/${S3_BUCKET}/${key}` };
    },
    download: async (key) => {
      const res = await s3.send(new GetObjectCommand({ Bucket: S3_BUCKET, Key: key }));
      return Buffer.from((await res.Body?.transformToByteArray()) ?? new Uint8Array(0));
    },
  };
}

function uploadDir(): string {
  return process.env.UPLOAD_DIR || fspath.resolve(process.cwd(), '.uploads');
}

async function createLocalStorage(): Promise<DocumentStorage> {
  const dir = uploadDir();
  return {
    upload: async (key, body) => {
      const filePath = fspath.join(dir, key);
      await fs.mkdir(fspath.dirname(filePath), { recursive: true });
      await fs.writeFile(filePath, body);
      return { url: `/uploads/${key}` };
    },
    download: async (key) => fs.readFile(fspath.join(dir, key)),
  };
}

// Test seam: overrides the storage resolver when explicitly set.
let overriddenStorage: DocumentStorage | null | undefined;
export function __setDocStorageForTests(storage: DocumentStorage | null | undefined): void {
  overriddenStorage = storage;
}

async function resolveStorage(): Promise<DocumentStorage> {
  if (overriddenStorage !== undefined) return overriddenStorage ?? createLocalStorage();
  if (isDocStorageConfigured()) return createS3Storage();
  return createLocalStorage();
}

export function sanitizeFileName(name: string): string {
  const safe = name.replace(/[^a-zA-Z0-9._-]/g, '_').replace(/_+/g, '_').slice(0, 120);
  return safe || 'document';
}

export function documentKey(studentId: string, fileName: string): string {
  return `documents/${studentId}/${randomUUID()}-${sanitizeFileName(fileName)}`;
}

export function keyFromDocumentUrl(url: string): string {
  const bucketPrefix = `${S3_ENDPOINT}/${S3_BUCKET}/`;
  if (url.startsWith(bucketPrefix)) return url.slice(bucketPrefix.length);
  if (url.startsWith('/uploads/')) return url.slice('/uploads/'.length);
  if (url.startsWith('documents/')) return url;
  if (url.startsWith('archive/')) return url;
  if (url.startsWith('guidelines/')) return url;
  return url;
}

export async function storeRequirementDocument(
  studentId: string,
  fileName: string,
  body: Buffer,
  contentType?: string
): Promise<StoredDocument> {
  const safe = sanitizeFileName(fileName);
  const storage = await resolveStorage();
  const { url } = await storage.upload(documentKey(studentId, safe), body, contentType);
  return { url, fileName: safe, storage: isDocStorageConfigured() ? 's3' : 'local' };
}

export async function downloadRequirementDocument(url: string): Promise<Buffer> {
  const storage = await resolveStorage();
  return storage.download(keyFromDocumentUrl(url));
}

export function archiveDocumentKey(fileName: string): string {
  return `archive/${randomUUID()}-${sanitizeFileName(fileName)}`;
}

export async function storeArchiveDocument(
  fileName: string,
  body: Buffer,
  contentType?: string
): Promise<StoredDocument> {
  const safe = sanitizeFileName(fileName);
  const storage = await resolveStorage();
  const { url } = await storage.upload(archiveDocumentKey(safe), body, contentType);
  return { url, fileName: safe, storage: isDocStorageConfigured() ? 's3' : 'local' };
}

export async function downloadArchiveDocument(url: string): Promise<Buffer> {
  const storage = await resolveStorage();
  return storage.download(keyFromDocumentUrl(url));
}

export function guidelineDocumentKey(fileName: string): string {
  return `guidelines/${randomUUID()}-${sanitizeFileName(fileName)}`;
}

export async function storeGuidelineDocument(
  fileName: string,
  body: Buffer,
  contentType?: string
): Promise<StoredDocument> {
  const safe = sanitizeFileName(fileName);
  const storage = await resolveStorage();
  const { url } = await storage.upload(guidelineDocumentKey(safe), body, contentType);
  return { url, fileName: safe, storage: isDocStorageConfigured() ? 's3' : 'local' };
}

export async function downloadGuidelineDocument(url: string): Promise<Buffer> {
  const storage = await resolveStorage();
  return storage.download(keyFromDocumentUrl(url));
}