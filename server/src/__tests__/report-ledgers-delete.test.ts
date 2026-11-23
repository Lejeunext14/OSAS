import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

// ---------------------------------------------------------------------------
// Report page masterlist deletions — admin-only DELETE endpoints added to
// reports.routes.ts for memberships, submitted documents and clearance rows.
// Every request is exercised against the live test database.
// ---------------------------------------------------------------------------

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';

let adminToken = '';
let studentToken = '';

let membershipId = '';
let submissionId = '';
let clearanceId = '';
let requirementIds: string[] = [];

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
  studentToken = await loginAs('903111222', 'password123');

  const [student, term] = await Promise.all([
    prisma.user.findFirst({ where: { role: 'STUDENT' } }),
    prisma.academicTerm.findFirst({ where: { isActive: true } }),
  ]);
  // Seeded students are already auto-enrolled in SSG and their course org, so
  // use an org they do not belong to for the disposable ledger row.
  const org = student
    ? await prisma.organization.findFirst({ where: { memberships: { none: { userId: student.id } } } })
    : null;
  if (!student || !org || !term) throw new Error('Seed data missing for ledger delete tests');

  const stamp = Date.now();
  const submissionRequirement = await prisma.requirementDefinition.create({
    data: {
      code: `TEST-DEL-DOC-${stamp}`,
      name: 'Ledger Delete Test Document',
      category: 'ADMINISTRATIVE',
    },
  });
  const clearanceRequirement = await prisma.requirementDefinition.create({
    data: {
      code: `TEST-DEL-CLR-${stamp}`,
      name: 'Ledger Delete Test Clearance',
      category: 'ADMINISTRATIVE',
    },
  });
  requirementIds = [submissionRequirement.id, clearanceRequirement.id];

  const membership = await prisma.orgMembership.create({
    data: { orgId: org.id, userId: student.id, role: 'MEMBER', status: 'ACTIVE' },
  });
  membershipId = membership.id;

  const submission = await prisma.studentRequirement.create({
    data: {
      studentId: student.id,
      requirementId: submissionRequirement.id,
      termId: term.id,
      status: 'SUBMITTED',
      proofDocumentUrl: 'documents/test-proof.pdf',
      fileName: 'test-proof.pdf',
    },
  });
  submissionId = submission.id;

  const clearance = await prisma.studentRequirement.create({
    data: {
      studentId: student.id,
      requirementId: clearanceRequirement.id,
      termId: term.id,
      status: 'CLEARED',
      verifiedAt: new Date(),
    },
  });
  clearanceId = clearance.id;
});

afterAll(async () => {
  await prisma.studentRequirement.deleteMany({ where: { id: { in: [submissionId, clearanceId] } } });
  await prisma.orgMembership.deleteMany({ where: { id: membershipId } });
  await prisma.auditLog.deleteMany({
    where: {
      targetId: { in: [membershipId, submissionId, clearanceId].filter(Boolean) },
    },
  });
  if (requirementIds.length > 0) {
    await prisma.requirementDefinition.deleteMany({ where: { id: { in: requirementIds } } });
  }
  await prisma.$disconnect();
});

describe('Report ledger deletions', () => {
  it('rejects unauthenticated requests (401)', async () => {
    const res = await request(app).delete(`/api/v1/reports/ledgers/memberships/${membershipId}`);
    expect(res.status).toBe(401);
  });

  it('rejects students (403)', async () => {
    const res = await request(app)
      .delete(`/api/v1/reports/ledgers/clearances/${clearanceId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('deletes an organization membership record and audits it (200)', async () => {
    const res = await request(app)
      .delete(`/api/v1/reports/ledgers/memberships/${membershipId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(membershipId);

    expect(await prisma.orgMembership.findUnique({ where: { id: membershipId } })).toBeNull();
    const audit = await prisma.auditLog.findFirst({
      where: { action: 'MEMBERSHIP_DELETE', targetId: membershipId },
    });
    expect(audit).toBeTruthy();
  });

  it('removes a submitted proof document but keeps the requirement row (200)', async () => {
    const res = await request(app)
      .delete(`/api/v1/reports/ledgers/submissions/${submissionId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);

    const row = await prisma.studentRequirement.findUnique({ where: { id: submissionId } });
    expect(row).toBeTruthy();
    expect(row?.proofDocumentUrl).toBeNull();
    expect(row?.fileName).toBeNull();
    expect(row?.status).toBe('PENDING');
  });

  it('deletes a clearance record and audits it (200)', async () => {
    const res = await request(app)
      .delete(`/api/v1/reports/ledgers/clearances/${clearanceId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(await prisma.studentRequirement.findUnique({ where: { id: clearanceId } })).toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'CLEARANCE_DELETE', targetId: clearanceId },
    });
    expect(audit).toBeTruthy();
  });

  it('returns 404 for records that do not exist', async () => {
    const missing = '00000000-0000-0000-0000-000000000000';
    const [membership, submission, clearance] = await Promise.all([
      request(app).delete(`/api/v1/reports/ledgers/memberships/${missing}`).set('Authorization', `Bearer ${adminToken}`),
      request(app).delete(`/api/v1/reports/ledgers/submissions/${missing}`).set('Authorization', `Bearer ${adminToken}`),
      request(app).delete(`/api/v1/reports/ledgers/clearances/${missing}`).set('Authorization', `Bearer ${adminToken}`),
    ]);
    expect(membership.status).toBe(404);
    expect(submission.status).toBe(404);
    expect(clearance.status).toBe(404);
  });
});
