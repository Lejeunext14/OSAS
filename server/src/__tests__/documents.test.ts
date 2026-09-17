import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

// ---------------------------------------------------------------------------
// Organization Archive (documents) API — live uploads from org accounts and
// SAS/admin, verified by admins, downloadable by owner/admin.
// ---------------------------------------------------------------------------

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const ORG_PADC = 'ORG-PADC';
const ORG_PADC_PASS = 'padc123';
const ORG_SSG = 'ORG-SSG';
const ORG_SSG_PASS = 'ssg123';
const STUDENT = '903111222';

let adminToken = '';
let padcToken = '';
let ssgToken = '';
let studentToken = '';

const createdIds: string[] = [];

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

afterAll(async () => {
  await prisma.archiveDocument.deleteMany({ where: { id: { in: createdIds } } });
  await prisma.auditLog.deleteMany({
    where: { action: { in: ['DOCUMENT_UPLOAD', 'DOCUMENT_VERIFY', 'DOCUMENT_DELETE'] } },
  });
  await prisma.$disconnect();
});

describe('Documents API (Organization Archive)', () => {
  beforeAll(async () => {
    adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    padcToken = await loginAs(ORG_PADC, ORG_PADC_PASS);
    ssgToken = await loginAs(ORG_SSG, ORG_SSG_PASS);
    studentToken = await loginAs(STUDENT, 'password123');
  });

  describe('auth guards', () => {
    it('rejects unauthenticated requests (401)', async () => {
      const res = await request(app).get('/api/v1/documents');
      expect(res.status).toBe(401);
    });

    it('rejects students (403)', async () => {
      const res = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${studentToken}`);
      expect(res.status).toBe(403);
    });
  });

  it('starts from an empty archive for the admin (200)', async () => {
    const res = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("lets an admin upload a SAS document (201, VERIFIED, origin 'sas')", async () => {
    const res = await request(app)
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('category', 'Student Government')
      .field('description', 'SAS admin upload')
      .attach('file', Buffer.from('%PDF-1.4 SAS announcement'), { filename: 'sas-announcement.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('VERIFIED');
    expect(res.body.originalName).toBe('sas-announcement.pdf');
    expect(res.body.origin).toEqual({ type: 'sas', orgCode: null, orgName: null });
    expect(res.body.uploadedBy).toBeTruthy();
    createdIds.push(res.body.id);
  });

  it("lets an organization upload a document (201, PENDING, origin = orgCode)", async () => {
    const res = await request(app)
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${padcToken}`)
      .attach('file', Buffer.from('XLSX-ORG-LIQUIDATION'), { filename: 'Org Liquidation Report.xlsx', contentType: 'application/vnd.ms-excel' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.originalName).toBe('Org Liquidation Report.xlsx');
    expect(res.body.origin.orgCode).toBe('PADC');
    expect(res.body.origin.orgName).toContain('Android');
    createdIds.push(res.body.id);
  });

  it('lets an organization list only its own documents (not SAS or other orgs)', async () => {
    const res = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${padcToken}`);
    expect(res.status).toBe(200);
    expect(res.body.every((d: { origin: { orgCode: string | null } }) => d.origin.orgCode === 'PADC')).toBe(true);
  });

  it('does not leak PADC documents to another organization', async () => {
    const res = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${ssgToken}`);
    expect(res.status).toBe(200);
    expect(res.body.length).toBe(0);
  });

  it('lets the owning organization download its document', async () => {
    const padcList = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${padcToken}`);
    const docId = padcList.body.at(0).id as string;
    const res = await request(app).get(`/api/v1/documents/${docId}/download`).set('Authorization', `Bearer ${padcToken}`);
    expect(res.status).toBe(200);
    expect(res.body.toString()).toBe('XLSX-ORG-LIQUIDATION');
  });

  it('blocks another organization from downloading (403)', async () => {
    const padcList = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${padcToken}`);
    const docId = padcList.body.at(0).id as string;
    const res = await request(app).get(`/api/v1/documents/${docId}/download`).set('Authorization', `Bearer ${ssgToken}`);
    expect(res.status).toBe(403);
  });

  it('lets the admin download any document', async () => {
    const list = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    const docId = list.body.find((d: { originalName: string }) => d.originalName === 'Org Liquidation Report.xlsx').id as string;
    const res = await request(app).get(`/api/v1/documents/${docId}/download`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.toString()).toBe('XLSX-ORG-LIQUIDATION');
  });

  it('returns 404 for a download of a missing document', async () => {
    const res = await request(app).get('/api/v1/documents/00000000-0000-0000-0000-000000000000/download').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('rejects organization attempts to verify (403)', async () => {
    const padcList = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${padcToken}`);
    const docId = padcList.body.at(0).id as string;
    const res = await request(app).patch(`/api/v1/documents/${docId}/verify`).set('Authorization', `Bearer ${padcToken}`);
    expect(res.status).toBe(403);
  });

  it('lets an admin verify a PENDING document', async () => {
    const list = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    const doc = list.body.find((d: { status: string; origin: { orgCode: string } }) => d.status === 'PENDING' && d.origin.orgCode === 'PADC');
    expect(doc).toBeTruthy();
    const res = await request(app).patch(`/api/v1/documents/${doc.id}/verify`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('VERIFIED');
  });

  it('lets an admin delete a document', async () => {
    const list = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    const docId = list.body.find((d: { originalName: string }) => d.originalName === 'sas-announcement.pdf').id as string;
    const res = await request(app).delete(`/api/v1/documents/${docId}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const after = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    expect(after.body.some((d: { id: string }) => d.id === docId)).toBe(false);
  });

  it('rejects organization attempts to delete (403)', async () => {
    const padcList = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${padcToken}`);
    const docId = padcList.body.at(0).id as string;
    const res = await request(app).delete(`/api/v1/documents/${docId}`).set('Authorization', `Bearer ${padcToken}`);
    expect(res.status).toBe(403);
  });

  it('rejects oversized uploads (413)', async () => {
    const res = await request(app)
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.alloc(16 * 1024 * 1024), { filename: 'big.bin' });
    expect(res.status).toBe(413);
  });
});

describe('Documents API (publish-import to archive)', () => {
  let batchId = '';
  let pubDocId = '';

  beforeAll(async () => {
    const admin = await prisma.user.findUnique({ where: { loginId: ADMIN_ID } });
    const batch = await prisma.importBatch.create({
      data: {
        fileName: 'bulk-student-import.csv',
        term: '2025-2026_FIRST_SEM',
        actorId: admin?.id ?? null,
        rows: [
          { rowNumber: 1, schoolId: '903111222', firstName: 'Test', lastName: 'Imported', course: 'BSIT', yearLevel: '2nd Year', section: 'A', department: 'CCS', campus: 'Main', action: 'CREATED' },
          { rowNumber: 2, schoolId: '903111333', firstName: 'Another', lastName: 'Trainee', course: 'BSIT', yearLevel: '2nd Year', section: 'B', department: 'CCS', campus: 'Main', action: 'UPDATED' },
        ],
        createdCount: 1,
        updatedCount: 1,
      },
    });
    batchId = batch.id;
  });

  afterAll(async () => {
    await prisma.archiveDocument.deleteMany({ where: { id: pubDocId } });
    await prisma.importBatch.deleteMany({ where: { id: batchId } });
    await prisma.auditLog.deleteMany({ where: { action: 'DOCUMENT_PUBLISH_IMPORT' } });
  });

  it('rejects organization attempts to publish (403)', async () => {
    const res = await request(app)
      .post('/api/v1/documents/publish-import')
      .set('Authorization', `Bearer ${padcToken}`)
      .send({ batchId });
    expect(res.status).toBe(403);
  });

  it('rejects a missing batchId (400)', async () => {
    const res = await request(app)
      .post('/api/v1/documents/publish-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('returns 404 for an unknown batch', async () => {
    const res = await request(app)
      .post('/api/v1/documents/publish-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ batchId: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(404);
  });

  it("publishes a batch as a PENDING SAS document (category 'Data Import', .xlsx)", async () => {
    const res = await request(app)
      .post('/api/v1/documents/publish-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ batchId });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('PENDING');
    expect(res.body.category).toBe('Data Import');
    expect(res.body.originalName).toBe('bulk-student-import.xlsx');
    expect(res.body.origin).toEqual({ type: 'sas', orgCode: null, orgName: null });
    pubDocId = res.body.id;
  });

  it('rejects republishing the same batch (409) and reports the existing document', async () => {
    const res = await request(app)
      .post('/api/v1/documents/publish-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ batchId });
    expect(res.status).toBe(409);
    expect(res.body.documentId).toBe(pubDocId);
  });

  it('surfaces the published documentId on the import batch list', async () => {
    const res = await request(app).get('/api/v1/reports/import-batches').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const batch = res.body.find((b: { id: string }) => b.id === batchId);
    expect(batch?.documentId).toBe(pubDocId);
  });

  it('exposes batchId on the archive documents list (Inspect-modal preview link)', async () => {
    const res = await request(app).get('/api/v1/documents').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const doc = res.body.find((d: { id: string }) => d.id === pubDocId);
    expect(doc?.batchId).toBe(batchId);
    expect(doc?.origin).toEqual({ type: 'sas', orgCode: null, orgName: null });
  });

  it('returns the import batch rows used as the modal content preview', async () => {
    const res = await request(app)
      .get(`/api/v1/reports/import-batches/${batchId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.rows).toHaveLength(2);
    expect(res.body.rows[0]).toMatchObject({
      rowNumber: 1,
      schoolId: '903111222',
      firstName: 'Test',
      lastName: 'Imported',
      action: 'CREATED',
    });
    expect(res.body.rows[1]).toMatchObject({ rowNumber: 2, action: 'UPDATED' });
  });

  it('lets an admin verify the published import document (VERIFIED)', async () => {
    const res = await request(app).patch(`/api/v1/documents/${pubDocId}/verify`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('VERIFIED');
  });
});