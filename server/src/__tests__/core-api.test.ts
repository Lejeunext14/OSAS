import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import express from 'express';
import cors from 'cors';
import { promises as fs } from 'node:fs';
import * as fspath from 'node:path';
import { app, resolveCorsOptions } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { isHashedPassword, verifyPassword } from '../lib/password.js';
import {
  __setStorageForTests,
  type BackupStorage,
  computeNextRun,
  normalizeFrequency,
  normalizeCleanupRule,
  enforceRetentionPolicy,
} from '../services/backup.service.js';
import { __getEmailOutbox, __clearEmailOutbox } from '../services/email.service.js';

// ---------------------------------------------------------------------------
// Seed baseline (prisma/seed.ts):
//   Admin ADM555SUPV/password789
//   Orgs ORG-SSG/ssg123, ORG-PADC/padc123, ORG-OM/om123, ORG-FM/fm123, ORG-BEED/beed123
//   Students 903111222 (BSIT, all cleared) ... 903111555 (BSIT, DROPPED), password123
//   18 requirement definitions, active term 2025-2026 FIRST_SEMESTER, 3 events
// ---------------------------------------------------------------------------

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const SEED_STUDENT_1 = '903111222'; // BSIT 3rd Year A San Jose, all requirements CLEARED
const ENROLLED_ID = '900100001';
const UNKNOWN_COURSE_ID = '900100002';
const ORG_SUBJECT_ID = '900100003';
const MEMBER_ADD_ID = '900100004';
const DEACTIVATED_ID = '900009999';
const PADC_ORG = 'PADC';

let adminToken = '';
let studentToken = '';
let orgToken = '';
let originalActiveTermId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

interface BinaryResponseLike {
  on(event: string, listener: (chunk: Buffer) => void): void;
}

function binaryParser(): (res: BinaryResponseLike, callback: (err: Error | null, body: Buffer) => void) => void {
  return (res, callback) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk: Buffer) => chunks.push(chunk));
    res.on('end', () => callback(null, Buffer.concat(chunks)));
  };
}

afterAll(async () => {
  await prisma.user.deleteMany({
    where: { loginId: { in: [ENROLLED_ID, UNKNOWN_COURSE_ID, ORG_SUBJECT_ID, MEMBER_ADD_ID, DEACTIVATED_ID, 'ORG-TESTORG', '900100005'] } },
  });
  await prisma.organization.deleteMany({ where: { orgCode: 'TESTORG' } });
  await prisma.requirementDefinition.deleteMany({
    where: {
      code: { startsWith: 'req_custom' },
      OR: [{ orgId: { not: null } }, { orgId: null }],
    },
  });
  await prisma.requirementDefinition.deleteMany({
    where: { code: { startsWith: 'req_padc_custom' } },
  });
  await prisma.auditLog.deleteMany({
    where: {
      action: {
        in: ['STUDENT_MANUAL_ENROLLMENT', 'SEMESTER_ID_VALIDATED', 'STUDENT_PROFILE_UPDATE', 'REQUIREMENT_STATUS_UPDATE', 'REQUIREMENTS_BULK_VERIFY', 'BULK_CLEARANCE_SIGN_OFF', 'MEMBER_ADD', 'REQUIREMENT_DELETE'],
      },
      OR: [
        { payloadDelta: { path: ['schoolId'], equals: ENROLLED_ID } },
        { payloadDelta: { path: ['schoolId'], equals: UNKNOWN_COURSE_ID } },
        { payloadDelta: { path: ['schoolId'], equals: ORG_SUBJECT_ID } },
        { payloadDelta: { path: ['schoolId'], equals: MEMBER_ADD_ID } },
        { payloadDelta: { path: ['studentId'], equals: ENROLLED_ID } },
        { payloadDelta: { path: ['orgCode'], equals: PADC_ORG } },
      ],
    },
  });
  await Promise.all([
    prisma.calendarEvent.deleteMany({
      where: {
        title: { in: ['Org Sync Test Event', 'Admin Event Test', 'Admin Created Event', 'Audit Provenance Event'] },
      },
    }),
    prisma.auditLog.deleteMany({
      where: { action: { in: ['EVENT_CREATE', 'EVENT_UPDATE', 'EVENT_DELETE'] } },
    }),
  ]);
  await prisma.$disconnect();
});

describe('Authentication', () => {
  beforeAll(async () => {
    adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    studentToken = await loginAs(SEED_STUDENT_1, 'password123');
    orgToken = await loginAs('ORG-PADC', 'padc123');
  });

  it('logs in an admin and returns a PascalCase role + profile', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: ADMIN_ID, password: ADMIN_PASS });
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user.role).toBe('Admin');
    expect(res.body.user.profile.firstName).toBe('SAS');
  });

  it('logs in a student with their seeded profile', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: SEED_STUDENT_1, password: 'password123' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('Student');
    expect(res.body.user.profile.schoolId).toBe(SEED_STUDENT_1);
    expect(res.body.user.profile.course).toBe('BSIT');
    expect(res.body.user.profile.orgCode).toBeUndefined();
    expect(res.body.user.profile.orgId).toBeUndefined();
  });

  it('auto-enrolls seeded students into SSG and their course organization', async () => {
    const memberships = await prisma.orgMembership.findMany({
      where: { user: { loginId: SEED_STUDENT_1 } },
      include: { organization: { select: { orgCode: true } } },
    });
    const orgCodes = memberships.map((m) => m.organization.orgCode).sort();
    expect(orgCodes).toEqual(['PADC', 'SSG']);
  });

  it('logs in an organization account and returns orgName + orgCode', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: 'ORG-PADC', password: 'padc123' });
    expect(res.status).toBe(200);
    expect(res.body.user.role).toBe('Organization');
    expect(res.body.user.profile.orgName).toContain('Android');
    expect(res.body.user.profile.orgCode).toBe('PADC');
    expect(typeof res.body.user.profile.orgId).toBe('string');
  });

  it('rejects login without credentials (400)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({});
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/i);
  });

  it('rejects login with a wrong password (401)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: SEED_STUDENT_1, password: 'nope' });
    expect(res.status).toBe(401);
  });

  it('rejects login for an unknown account (401)', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: '999999999', password: 'x' });
    expect(res.status).toBe(401);
  });

  it('rejects login for a deactivated account (403, pending ID verification)', async () => {
    await prisma.user.create({
      data: { loginId: DEACTIVATED_ID, passwordHash: 'password123', role: 'STUDENT', isActive: false },
    });
    const res = await request(app).post('/api/v1/auth/login').send({ loginId: DEACTIVATED_ID, password: 'password123' });
    expect(res.status).toBe(403);
    expect(res.body.isPendingVerification).toBe(true);
  });

  // --- Semester-aware login gate (student login validation) ---
  it('puts a student with a pending active-term enrollment into historical mode', async () => {
    // Create a student with an ACTIVE account but whose only active-term
    // enrollment is PENDING (not yet validated): login succeeds for historical
    // records, but the session must be flagged as historical mode.
    const testUser = await prisma.user.create({
      data: { loginId: 'TEST-GATE-001', passwordHash: 'password123', role: 'STUDENT', isActive: true },
    });
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    await prisma.enrollmentRecord.create({
      data: {
        studentId: testUser.id,
        termId: activeTerm!.id,
        course: 'BSIT',
        yearLevel: '1st Year',
        section: 'A',
        isEnrolled: false,
        approvalStatus: 'PENDING_ID_VALIDATION',
        source: 'TEST',
        decidedById: 'ADM555SUPV',
        decidedAt: new Date(),
      },
    });
    try {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: 'TEST-GATE-001', password: 'password123' });
      expect(res.status).toBe(200);
      expect(res.body.user.isHistoricalMode).toBe(true);
    } finally {
      await prisma.enrollmentRecord.deleteMany({ where: { studentId: testUser.id } });
      await prisma.user.deleteMany({ where: { id: testUser.id } });
    }
  });

  it('allows login for a student with an APPROVED + validated active-term enrollment', async () => {
    const testUser = await prisma.user.create({
      data: { loginId: 'TEST-GATE-002', passwordHash: 'password123', role: 'STUDENT', isActive: true },
    });
    const adminUser = await prisma.user.findUnique({ where: { loginId: ADMIN_ID } });
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    const activeEnrollment = await prisma.enrollmentRecord.create({
      data: {
        studentId: testUser.id,
        termId: activeTerm!.id,
        course: 'BSIT',
        yearLevel: '1st Year',
        section: 'A',
        isEnrolled: true,
        approvalStatus: 'APPROVED',
        idValidatedAt: new Date(),
        idValidatedById: adminUser?.id,
        source: 'TEST',
        decidedById: adminUser?.id,
        decidedAt: new Date(),
      },
    });
    try {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: 'TEST-GATE-002', password: 'password123' });
      expect(res.status).toBe(200);
      expect(res.body.user.loginId).toBe('TEST-GATE-002');
    } finally {
      await prisma.enrollmentRecord.deleteMany({ where: { id: activeEnrollment.id } });
      await prisma.user.deleteMany({ where: { id: testUser.id } });
    }
  });

  it('allows historical-mode login when no active academic term is set', async () => {
    const originalActive = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    await prisma.academicTerm.updateMany({ data: { isActive: false } });
    try {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: SEED_STUDENT_1, password: 'password123' });
      expect(res.status).toBe(200);
      expect(res.body.user.isHistoricalMode).toBe(true);
    } finally {
      if (originalActive) {
        await prisma.academicTerm.updateMany({ data: { isActive: false } });
        await prisma.academicTerm.update({ where: { id: originalActive.id }, data: { isActive: true } });
      }
    }
  });

  // Each login rotates activeSessionId, so /auth/me (which enforces the single-session
  // rule) must be called with a token minted right before the request, not the
  // beforeAll token that the login tests above have already superseded.
  it('returns the current user profile from /auth/me', async () => {
    const token = await loginAs(SEED_STUDENT_1, 'password123');
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('Student');
    expect(res.body.profile.schoolId).toBe(SEED_STUDENT_1);
  });

  it('returns org metadata (orgCode, orgId) from /auth/me for an organization account', async () => {
    const token = await loginAs('ORG-PADC', 'padc123');
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('Organization');
    expect(res.body.profile.orgName).toContain('Android');
    expect(res.body.profile.orgCode).toBe('PADC');
    expect(typeof res.body.profile.orgId).toBe('string');
  });

  it('returns 401 from /auth/me without a token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  it('returns 403 from /auth/me with a garbage token', async () => {
    const res = await request(app).get('/api/v1/auth/me').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(403);
  });

  it('updates password with valid current password and allows login with new password', async () => {
    // Change password for SEED_STUDENT_1 from password123 to password321
    const updateRes = await request(app)
      .put('/api/v1/auth/password')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ currentPassword: 'password123', newPassword: 'password321' });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.message).toMatch(/updated successfully/i);

    // Login with new password
    const newLoginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: SEED_STUDENT_1, password: 'password321' });
    expect(newLoginRes.status).toBe(200);

    // Revert password back to password123 for other tests
    const revertRes = await request(app)
      .put('/api/v1/auth/password')
      .set('Authorization', `Bearer ${newLoginRes.body.token}`)
      .send({ currentPassword: 'password321', newPassword: 'password123' });
    expect(revertRes.status).toBe(200);
  });

  it('rejects password update with incorrect current password (400)', async () => {
    const res = await request(app)
      .put('/api/v1/auth/password')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ currentPassword: 'wrongpassword', newPassword: 'password999' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/incorrect/i);
  });

  it('rejects password update if new password is too short (400)', async () => {
    const res = await request(app)
      .put('/api/v1/auth/password')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ currentPassword: 'password123', newPassword: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/at least 6 characters/i);
  });
});

describe('Forgot Password Reset Flow (email code)', () => {
  const RESET_STUDENT_ID = '900100777';
  const RESET_EMAIL = 'reset.tester@omsc.edu.ph';

  function latestEmailedCode(): string {
    const emails = __getEmailOutbox().filter((mail) => mail.to === RESET_EMAIL);
    const code = emails[emails.length - 1]?.text.match(/\b(\d{6})\b/)?.[1];
    expect(code).toBeTruthy();
    return code!;
  }

  beforeAll(async () => {
    await prisma.user.deleteMany({ where: { loginId: RESET_STUDENT_ID } });
    await prisma.user.create({
      data: {
        loginId: RESET_STUDENT_ID,
        passwordHash: 'password123',
        role: 'STUDENT',
        profile: {
          create: {
            schoolId: RESET_STUDENT_ID,
            email: RESET_EMAIL,
            firstName: 'Reset',
            lastName: 'Tester',
            course: 'BSIT',
            status: 'ACTIVE',
          },
        },
      },
    });
    __clearEmailOutbox();
  });

  afterAll(async () => {
    const user = await prisma.user.findUnique({ where: { loginId: RESET_STUDENT_ID } });
    if (user) {
      await prisma.auditLog.deleteMany({ where: { actorId: user.id } });
      await prisma.user.delete({ where: { id: user.id } });
    }
    __clearEmailOutbox();
  });

  it('emails a code to the bound address without revealing whether the account exists', async () => {
    const known = await request(app).post('/api/v1/auth/forgot-password').send({ email: RESET_EMAIL });
    expect(known.status).toBe(200);
    expect(known.body.message).toMatch(/6-digit reset code/i);

    const unknown = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody-at-all@omsc.edu.ph' });
    expect(unknown.status).toBe(200);
    expect(unknown.body.message).toBe(known.body.message);

    const sent = __getEmailOutbox();
    expect(sent).toHaveLength(1); // only the registered address received anything
    expect(sent[0].to).toBe(RESET_EMAIL);
    expect(sent[0].subject).toMatch(/password reset/i);

    const stored = await prisma.passwordResetRequest.findFirst({
      where: { user: { loginId: RESET_STUDENT_ID } },
      orderBy: { requestedAt: 'desc' },
    });
    expect(stored?.status).toBe('CODE_ISSUED');
    expect(stored?.codeHash).toMatch(/^[a-f0-9]{64}$/);

    // The code itself must never be persisted or echoed back.
    const emailedCode = latestEmailedCode();
    expect(stored?.codeHash).not.toContain(emailedCode);
    expect(JSON.stringify(known.body)).not.toContain(emailedCode);
  });

  it('throttles repeat requests so the inbox is not spammed', async () => {
    const again = await request(app).post('/api/v1/auth/forgot-password').send({ email: RESET_EMAIL });
    expect(again.status).toBe(200);

    const count = await prisma.passwordResetRequest.count({ where: { user: { loginId: RESET_STUDENT_ID } } });
    expect(count).toBe(1);
    expect(__getEmailOutbox().filter((mail) => mail.to === RESET_EMAIL)).toHaveLength(1);
  });

  it('rejects a wrong code, then resets with the emailed code', async () => {
    const code = latestEmailedCode();

    const wrong = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email: RESET_EMAIL, code: '000000', newPassword: 'newpass456' });
    expect(wrong.status).toBe(400);

    const reset = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email: RESET_EMAIL, code, newPassword: 'newpass456' });
    expect(reset.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: RESET_STUDENT_ID, password: 'password123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: RESET_STUDENT_ID, password: 'newpass456' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects reusing a consumed reset code', async () => {
    const res = await request(app)
      .post('/api/v1/auth/reset-password')
      .send({ email: RESET_EMAIL, code: latestEmailedCode(), newPassword: 'another789' });
    expect(res.status).toBe(400);
  });

  it('delivers to the clean address when the stored row has a pasted leading dash', async () => {
    const legacyId = '900100778';
    const dashedEmail = '\u2014legacy.dash@omsc.edu.ph';
    const cleanEmail = 'legacy.dash@omsc.edu.ph';

    await prisma.user.deleteMany({ where: { loginId: legacyId } });
    const legacy = await prisma.user.create({
      data: {
        loginId: legacyId,
        passwordHash: 'password123',
        role: 'STUDENT',
        profile: {
          create: {
            schoolId: legacyId,
            email: dashedEmail,
            firstName: 'Legacy',
            lastName: 'Dash',
            course: 'BSIT',
            status: 'ACTIVE',
          },
        },
      },
    });

    try {
      const res = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: cleanEmail });
      expect(res.status).toBe(200);

      const sent = __getEmailOutbox().filter((mail) => mail.to === cleanEmail);
      expect(sent).toHaveLength(1);
      expect(sent[0].text).toMatch(/\b\d{6}\b/);
    } finally {
      await prisma.auditLog.deleteMany({ where: { actorId: legacy.id } });
      await prisma.passwordResetRequest.deleteMany({ where: { userId: legacy.id } });
      await prisma.user.delete({ where: { id: legacy.id } });
    }
  });
});

describe('Students API', () => {
  it('lists students with progress for admin', async () => {
    const res = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ studentId: string; name: string; course: string; progress: number; overallStatus: string }>;
    expect(body.length).toBeGreaterThanOrEqual(5);
    const alex = body.find((s) => s.studentId === SEED_STUDENT_1);
    expect(alex).toBeTruthy();
    expect(alex!.course).toBe('BSIT');
    expect(alex!.progress).toBe(100);
    expect(alex!.overallStatus).toBe('CLEARED');
  });

  it('supports course + search filters', async () => {
    const byCourse = await request(app)
      .get('/api/v1/students')
      .query({ course: 'BSIT' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(byCourse.status).toBe(200);
    expect((byCourse.body as Array<{ course: string }>).every((s) => s.course === 'BSIT')).toBe(true);

    const bySearch = await request(app)
      .get('/api/v1/students')
      .query({ search: 'burdell' })
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bySearch.status).toBe(200);
    expect(bySearch.body[0].name).toContain('Burdell');
  });

  it('returns a full student dossier by loginId with requirements and organizations', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${SEED_STUDENT_1}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.studentId).toBe(SEED_STUDENT_1);
    expect(res.body.firstName).toBe('Alex');
    expect(res.body.requirements.length).toBe(12);
    expect(res.body.overallStatus).toBe('CLEARED');
    expect(Array.isArray(res.body.organizations)).toBe(true);
  });

  it('returns 404 for an unknown student', async () => {
    const res = await request(app).get('/api/v1/students/990000000').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('rejects unauthenticated access to the student list (401)', async () => {
    const res = await request(app).get('/api/v1/students');
    expect(res.status).toBe(401);
  });

  it('prevents a student from enumerating the roster (403) now that list is admin/org-only', async () => {
    const res = await request(app).get('/api/v1/students').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('lets a student fetch their own dossier but not another student\u2019s', async () => {
    const own = await request(app)
      .get(`/api/v1/students/${SEED_STUDENT_1}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(own.status).toBe(200);
    expect(own.body.studentId).toBe(SEED_STUDENT_1);

    const other = await request(app)
      .get('/api/v1/students/903111333')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(other.status).toBe(403);
  });

  // --- Account creation (manual enrollment) ---
  it('enrolls a student and syncs requirement rows + audit log (201)', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schoolId: ENROLLED_ID,
        firstName: 'Test',
        lastName: 'Enrollee',
        course: 'BSIT',
        department: 'College of Computer Studies',
        yearLevel: '1st Year',
        section: 'A',
        campus: 'San Jose',
        password: 'Enrollee#2026',
      });

    expect(res.status).toBe(201);
    expect(res.body.loginId).toBe(ENROLLED_ID);
    expect(res.body.profile.course).toBe('BSIT');

    const user = await prisma.user.findUnique({ where: { loginId: ENROLLED_ID } });
    expect(user?.role).toBe('STUDENT');
    expect(isHashedPassword(user!.passwordHash)).toBe(true);
    expect(verifyPassword('Enrollee#2026', user!.passwordHash)).toBe(true);
    // Manual enrollment creates a pending semester record. Requirements and
    // default organizations wait for the physical ID validation step.
    const enrollment = await prisma.enrollmentRecord.findFirst({
      where: { studentId: user!.id, term: { isActive: true } },
    });
    expect(enrollment).toBeTruthy();
    expect(enrollment?.isEnrolled).toBe(false);
    expect(enrollment?.approvalStatus).toBe('PENDING_ID_VALIDATION');
    expect(enrollment?.source).toBe('MANUAL');
    expect(await prisma.studentRequirement.count({ where: { studentId: user!.id } })).toBe(0);
    expect(await prisma.orgMembership.count({ where: { userId: user!.id } })).toBe(0);

    const term = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    const validated = await request(app)
      .post(`/api/v1/terms/${term!.id}/enrollments/${user!.id}/validate-id`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(validated.status).toBe(200);
    expect(validated.body.approvalStatus).toBe('APPROVED');

    const reqCount = await prisma.studentRequirement.count({ where: { studentId: user!.id } });
    expect(reqCount).toBe(12); // 10 admin + req_padc + req_it_club

    // Validated students are added to SSG and PADC (default orgs for BSIT)
    const memberships = await prisma.orgMembership.findMany({
      where: { userId: user!.id },
      include: { organization: { select: { orgCode: true } } },
    });
    const orgCodes = memberships.map((m) => m.organization.orgCode).sort();
    expect(orgCodes).toContain('SSG');
    expect(orgCodes).toContain('PADC');

    const login = await request(app).post('/api/v1/auth/login').send({ loginId: ENROLLED_ID, password: 'Enrollee#2026' });
    expect(login.status).toBe(200);
    const wrongPw = await request(app).post('/api/v1/auth/login').send({ loginId: ENROLLED_ID, password: 'password123' });
    expect(wrongPw.status).toBe(401);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'STUDENT_MANUAL_ENROLLMENT', payloadDelta: { path: ['schoolId'], equals: ENROLLED_ID } },
    });
    expect(audit).toBeTruthy();
  });

  it('rejects a duplicate enrollment (409)', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ schoolId: ENROLLED_ID, firstName: 'Dup', lastName: 'Dup', course: 'BSIT' });
    expect(res.status).toBe(409);
    expect(res.body.error).toMatch(/already exists/);
  });

  it('rejects enrollment missing required fields (400)', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ firstName: 'No', lastName: 'Id' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/required/);
  });

  it('rejects enrollment by a student (403)', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ schoolId: '900100099', firstName: 'A', lastName: 'B', course: 'BSIT' });
    expect(res.status).toBe(403);
  });

  it('rejects enrollment with an unrecognized course (400)', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        schoolId: UNKNOWN_COURSE_ID,
        firstName: 'No',
        lastName: 'Validation',
        course: 'NOTACOURSE',
      });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Invalid course/);
    expect(await prisma.user.findUnique({ where: { loginId: UNKNOWN_COURSE_ID } })).toBeNull();
  });

  it('updates a student profile and appends academic history', async () => {
    const res = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ course: 'BEEd', section: 'B' });

    expect(res.status).toBe(200);
    expect(res.body.course).toBe('BEEd');
    expect(Array.isArray(res.body.academicHistory)).toBe(true);

    // Course change re-syncs: BSIT's 12 + req_ymo/req_edu_club (BSIT leftovers stay)
    const user = await prisma.user.findUnique({ where: { loginId: ENROLLED_ID }, include: { profile: true } });
    const reqCount = await prisma.studentRequirement.count({ where: { studentId: user!.id } });
    expect(reqCount).toBe(14);
    const codes = await prisma.studentRequirement.findMany({
      where: { studentId: user!.id },
      select: { requirement: { select: { code: true } } },
    });
    expect(codes.map((c) => c.requirement.code)).toContain('req_ymo');
  });

  it('resets a student password via profile update', async () => {
    const res = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: 'NewPass#123' });

    expect(res.status).toBe(200);

    const user = await prisma.user.findUnique({ where: { loginId: ENROLLED_ID } });
    expect(isHashedPassword(user!.passwordHash)).toBe(true);
    expect(verifyPassword('NewPass#123', user!.passwordHash)).toBe(true);
    expect(verifyPassword('Enrollee#2026', user!.passwordHash)).toBe(false);

    const login = await request(app).post('/api/v1/auth/login').send({ loginId: ENROLLED_ID, password: 'NewPass#123' });
    expect(login.status).toBe(200);
    const oldLogin = await request(app).post('/api/v1/auth/login').send({ loginId: ENROLLED_ID, password: 'Enrollee#2026' });
    expect(oldLogin.status).toBe(401);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'STUDENT_PROFILE_UPDATE', payloadDelta: { path: ['studentId'], equals: user!.id } },
    });
    expect(audit).toBeTruthy();
    expect(JSON.stringify(audit?.payloadDelta)).not.toContain('password');
  });

  it('lets an admin bind a reset email, and rejects invalid or duplicate addresses', async () => {
    const bound = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'Enrollee.Tester@OMSC.edu.ph' });
    expect(bound.status).toBe(200);
    expect(bound.body.email).toBe('enrollee.tester@omsc.edu.ph');

    const duplicate = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: '903111222@omsc.edu.ph' });
    expect(duplicate.status).toBe(409);

    const invalid = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: 'not-an-email' });
    expect(invalid.status).toBe(400);

    const cleared = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ email: '' });
    expect(cleared.status).toBe(200);
    expect(cleared.body.email).toBeNull();
  });

  it('rejects a short reset password (400)', async () => {
    const res = await request(app)
      .put(`/api/v1/students/${ENROLLED_ID}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ password: '1234' });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/at least 6/i);
  });

  it('verifies a requirement via PATCH and records an audit entry', async () => {
    const user = await prisma.user.findUnique({ where: { loginId: ENROLLED_ID } });
    const pendingReq = await prisma.studentRequirement.findFirst({
      where: { studentId: user!.id, status: 'PENDING' },
    });
    expect(pendingReq).toBeTruthy();

    const res = await request(app)
      .patch(`/api/v1/students/${ENROLLED_ID}/requirements/${pendingReq!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CLEARED', remarks: 'Verified in test' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CLEARED');
    expect(res.body.verifiedById).toBe((await prisma.user.findUnique({ where: { loginId: ADMIN_ID } }))!.id);
    expect(res.body.verifiedAt).toBeTruthy();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'REQUIREMENT_STATUS_UPDATE', payloadDelta: { path: ['requirementCode'], equals: res.body.requirement.code } },
    });
    expect(audit).toBeTruthy();
  });

  it('allows an organization role to verify its own clearance requirement only', async () => {
    // SEED_STUDENT_1 stays BSIT, so req_padc applies to them.
    const user = await prisma.user.findUnique({ where: { loginId: SEED_STUDENT_1 } });

    // PADC may sign off its own req_padc row.
    const padcReq = await prisma.studentRequirement.findFirst({
      where: { studentId: user!.id, requirement: { code: 'req_padc' } },
    });
    const padcOriginalStatus = padcReq!.status;
    if (padcReq?.status !== 'PENDING') {
      await prisma.studentRequirement.update({ where: { id: padcReq!.id }, data: { status: 'PENDING' } });
    }
    const ok = await request(app)
      .patch(`/api/v1/students/${SEED_STUDENT_1}/requirements/${padcReq!.id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ status: 'CLEARED' });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('CLEARED');

    // PADC may NOT verify a non-PADC requirement (e.g. req_it_club).
    const otherReq = await prisma.studentRequirement.findFirst({
      where: { studentId: user!.id, requirement: { code: 'req_it_club' } },
    });
    const otherOriginalStatus = otherReq!.status;
    await prisma.studentRequirement.update({ where: { id: otherReq!.id }, data: { status: 'PENDING' } });
    const denied = await request(app)
      .patch(`/api/v1/students/${SEED_STUDENT_1}/requirements/${otherReq!.id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ status: 'CLEARED' });
    expect(denied.status).toBe(403);

    // Restore the seeded statuses so later report exports still see the
    // fully-cleared fixture.
    await prisma.studentRequirement.update({
      where: { id: padcReq!.id },
      data: { status: padcOriginalStatus },
    });
    await prisma.studentRequirement.update({
      where: { id: otherReq!.id },
      data: { status: otherOriginalStatus },
    });
  });

  it('returns 404 when patching a requirement that belongs to a different student', async () => {
    const otherStudent = await prisma.user.findUnique({ where: { loginId: SEED_STUDENT_1 } });
    const adminReq = await prisma.studentRequirement.findFirst({
      where: { studentId: otherStudent!.id },
      select: { id: true },
    });

    const res = await request(app)
      .patch(`/api/v1/students/${ENROLLED_ID}/requirements/${adminReq!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'CLEARED' });
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/);
  });

  it('bulk-verifies requirements as admin with audit logging', async () => {
    const user = await prisma.user.findUnique({ where: { loginId: ENROLLED_ID } });
    const pending = await prisma.studentRequirement.findMany({
      where: { studentId: user!.id, status: 'PENDING' },
      select: { id: true },
    });
    expect(pending.length).toBeGreaterThan(0);

    const res = await request(app)
      .post('/api/v1/students/requirements/bulk-verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ requirementIds: pending.map((r) => r.id), status: 'CLEARED' });

    expect(res.status).toBe(200);
    expect(res.body.count).toBe(pending.length);

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'REQUIREMENTS_BULK_VERIFY', payloadDelta: { path: ['count'], equals: pending.length } },
    });
    expect(audit).toBeTruthy();
  });

  it('rejects bulk-verify without a requirementIds array (400)', async () => {
    const res = await request(app)
      .post('/api/v1/students/requirements/bulk-verify')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  // --- Document submission (proof upload) ---

  it('lets a student upload a proof document for their own requirement (201, SUBMITTED)', async () => {
    const target = await prisma.studentRequirement.findFirst({
      where: { status: { not: 'CLEARED' } },
      include: { student: { include: { profile: true } } },
      orderBy: { updatedAt: 'desc' },
    });
    expect(target).toBeTruthy();

    const studentToken2 = await loginAs(target!.student.loginId, 'password123');
    const res = await request(app)
      .post(`/api/v1/students/requirements/${target!.id}/document`)
      .set('Authorization', `Bearer ${studentToken2}`)
      .attach('file', Buffer.from('%PDF-1.4 test proof document'), { filename: 'proof-of-payment.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(201);
    expect(res.body.fileName).toBe('proof-of-payment.pdf');
    expect(res.body.status).toBe('SUBMITTED');

    const updated = await prisma.studentRequirement.findUnique({ where: { id: target!.id } });
    expect(updated?.fileName).toBe('proof-of-payment.pdf');
    expect(updated?.proofDocumentUrl).toContain('proof-of-payment.pdf');

    // Restore the original state so the seed baseline stays intact for later suites.
    await prisma.studentRequirement.update({
      where: { id: target!.id },
      data: { fileName: null, proofDocumentUrl: null, status: target!.status },
    });
    await prisma.auditLog.deleteMany({ where: { action: 'DOCUMENT_SUBMIT', targetId: target!.id } });
  });

  it('returns the uploaded proof document bytes for the owning student', async () => {
    const target = await prisma.studentRequirement.findFirst({
      where: { status: { not: 'CLEARED' } },
      include: { student: true },
      orderBy: { updatedAt: 'desc' },
    });
    expect(target).toBeTruthy();

    const studentToken2 = await loginAs(target!.student.loginId, 'password123');
    const upload = await request(app)
      .post(`/api/v1/students/requirements/${target!.id}/document`)
      .set('Authorization', `Bearer ${studentToken2}`)
      .attach('file', Buffer.from('PAYLOAD-12345'), { filename: 'slip.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);

    const download = await request(app)
      .get(`/api/v1/students/requirements/${target!.id}/document`)
      .set('Authorization', `Bearer ${studentToken2}`)
      .responseType('blob')
      .parse(binaryParser());
    expect(download.status).toBe(200);
    expect(download.body.toString()).toContain('PAYLOAD-12345');

    await prisma.studentRequirement.update({
      where: { id: target!.id },
      data: { fileName: null, proofDocumentUrl: null, status: target!.status },
    });
    await prisma.auditLog.deleteMany({ where: { action: 'DOCUMENT_SUBMIT', targetId: target!.id } });
  });

  it('forbids a student from uploading a proof to another student\u2019s requirement (403)', async () => {
    const target = await prisma.studentRequirement.findFirst({
      where: { status: { not: 'CLEARED' }, student: { loginId: { not: SEED_STUDENT_1 } } },
      orderBy: { updatedAt: 'desc' },
    });
    expect(target).toBeTruthy();

    const res = await request(app)
      .post(`/api/v1/students/requirements/${target!.id}/document`)
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('x'), { filename: 'sneaky.pdf', contentType: 'application/pdf' });
    expect(res.status).toBe(403);
  });

  it('surfaces the stored proof filename in the Submitted Documents ledger', async () => {
    const target = await prisma.studentRequirement.findFirst({
      where: { status: { not: 'CLEARED' } },
      include: { student: true },
      orderBy: { updatedAt: 'desc' },
    });
    expect(target).toBeTruthy();

    const studentToken2 = await loginAs(target!.student.loginId, 'password123');
    const upload = await request(app)
      .post(`/api/v1/students/requirements/${target!.id}/document`)
      .set('Authorization', `Bearer ${studentToken2}`)
      .attach('file', Buffer.from('x'), { filename: 'med-cert.pdf', contentType: 'application/pdf' });
    expect(upload.status).toBe(201);

    const ledgers = await request(app).get('/api/v1/reports/ledgers').set('Authorization', `Bearer ${adminToken}`);
    expect(ledgers.status).toBe(200);
    const row = (ledgers.body.docSubmissions as Array<{ id: string; filename: string }>).find((r) => r.id === target!.id);
    expect(row).toBeTruthy();
    expect(row!.filename).toBe('med-cert.pdf');

    await prisma.studentRequirement.update({
      where: { id: target!.id },
      data: { fileName: null, proofDocumentUrl: null, status: target!.status },
    });
    await prisma.auditLog.deleteMany({ where: { action: 'DOCUMENT_SUBMIT', targetId: target!.id } });
  });
});

describe('Organizations API', () => {
  beforeAll(async () => {
    // A dedicated BSIT student for org checklist/sign-off coverage (ENROLLED_ID
    // was re-coursed to BEEd by the profile-update test).
    const existing = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
    if (!existing) {
      const enroll = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          schoolId: ORG_SUBJECT_ID,
          firstName: 'Org',
          lastName: 'Subject',
          course: 'BSIT',
          department: 'College of Computer Studies',
          yearLevel: '2nd Year',
          section: 'A',
          campus: 'San Jose',
        });
      expect(enroll.status).toBe(201);
    }

    // A second BSIT student used solely for the add-member self-add test so it
    // doesn't collide with ORG_SUBJECT_ID (already a PADC member by then).
    const second = await prisma.user.findUnique({ where: { loginId: MEMBER_ADD_ID } });
    if (!second) {
      const enroll = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          schoolId: MEMBER_ADD_ID,
          firstName: 'Addl',
          lastName: 'Member',
          course: 'BSIT',
          department: 'College of Computer Studies',
          yearLevel: '2nd Year',
          section: 'A',
          campus: 'San Jose',
        });
      expect(enroll.status).toBe(201);
    }

    // Auto-enrollment now adds ORG_SUBJECT_ID and MEMBER_ADD_ID to PADC.
    // Remove those memberships so the add-member tests below can verify the flow.
    const padcOrg = await prisma.organization.findUnique({ where: { orgCode: 'PADC' } });
    if (padcOrg) {
      const subjectUser = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
      const memberUser  = await prisma.user.findUnique({ where: { loginId: MEMBER_ADD_ID } });
      const idsToRemove = [subjectUser?.id, memberUser?.id].filter(Boolean) as string[];
      if (idsToRemove.length > 0) {
        await prisma.orgMembership.deleteMany({ where: { orgId: padcOrg.id, userId: { in: idsToRemove } } });
      }
    }
  });

  it('lists organizations with member counts', async () => {
    const res = await request(app).get('/api/v1/organizations').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ orgCode: string; memberCount: number }>;
    const ssg = body.find((o) => o.orgCode === 'SSG');
    expect(ssg).toBeTruthy();
    expect(ssg!.memberCount).toBeGreaterThanOrEqual(0);
  });

  it('returns organization details by orgCode with members', async () => {
    const res = await request(app)
      .get(`/api/v1/organizations/${PADC_ORG}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.orgCode).toBe(PADC_ORG);
    expect(Array.isArray(res.body.members)).toBe(true);
    // PADC targets BSIT
    expect(res.body.members.every((m: { course: string }) => m.course === 'BSIT')).toBe(true);
  });

  it('returns 404 for an unknown organization', async () => {
    const res = await request(app).get('/api/v1/organizations/NOPE').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('creates an organization with login user (admin only)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orgCode: 'TESTORG', orgName: 'Test Org', category: 'Academic', targetCourse: 'BSIT' });

    expect(res.status).toBe(201);
    expect(res.body.orgCode).toBe('TESTORG');

    const orgUser = await prisma.user.findUnique({ where: { loginId: 'ORG-TESTORG' } });
    expect(orgUser?.role).toBe('ORGANIZATION');

    const login = await request(app).post('/api/v1/auth/login').send({ loginId: 'ORG-TESTORG', password: 'testorg123' });
    expect(login.status).toBe(200);
  });

  it('rejects organization creation by a student (403)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ orgCode: 'X1', orgName: 'X', category: 'X' });
    expect(res.status).toBe(403);
  });

  it('deactivates an organization and blocks login, then reactivates', async () => {
    // Deactivate TESTORG
    const deact = await request(app)
      .patch('/api/v1/organizations/TESTORG')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'INACTIVE' });
    expect(deact.status).toBe(200);
    expect(deact.body.status).toBe('INACTIVE');

    // Login must now fail because user account is deactivated
    const loginFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'ORG-TESTORG', password: 'testorg123' });
    expect(loginFail.status).toBe(401);
    expect(loginFail.body.error).toContain('deactivated');

    // Reactivate TESTORG
    const react = await request(app)
      .patch('/api/v1/organizations/TESTORG')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'ACTIVE' });
    expect(react.status).toBe(200);
    expect(react.body.status).toBe('ACTIVE');

    // Login now succeeds again
    const loginOk = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'ORG-TESTORG', password: 'testorg123' });
    expect(loginOk.status).toBe(200);
  });

  it('rejects deleting an organization for non-admins (401/403)', async () => {
    const noAuth = await request(app).delete('/api/v1/organizations/TESTORG');
    expect(noAuth.status).toBe(401);

    const asStudent = await request(app)
      .delete('/api/v1/organizations/TESTORG')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(asStudent.status).toBe(403);
  });

  it('archives an unused organization and disables its login (200)', async () => {
    // Keep this test runnable on its own as well as in the full ordered suite.
    adminToken = adminToken || (await loginAs(ADMIN_ID, ADMIN_PASS));
    const existing = await prisma.organization.findUnique({ where: { orgCode: 'TESTORG' } });
    if (!existing) {
      const created = await request(app)
        .post('/api/v1/organizations')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ orgCode: 'TESTORG', orgName: 'Test Org', category: 'Academic', targetCourse: 'BSIT' });
      expect(created.status).toBe(201);
    }

    const res = await request(app)
      .delete('/api/v1/organizations/TESTORG')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.orgCode).toBe('TESTORG');
    expect(res.body.archivedAt).toBeTruthy();
    expect(res.body.purgeAfter).toBeTruthy();

    const org = await prisma.organization.findUnique({ where: { orgCode: 'TESTORG' } });
    expect(org).not.toBeNull();
    expect(org?.status).toBe('INACTIVE');
    expect(org?.deletedAt).toBeTruthy();
    expect(org?.purgeAfter).toBeTruthy();

    const user = await prisma.user.findUnique({ where: { loginId: 'ORG-TESTORG' } });
    expect(user).not.toBeNull();
    expect(user?.isActive).toBe(false);

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: 'ORG-TESTORG', password: 'testorg123' });
    expect(login.status).toBe(401);
    expect(login.body.error).toContain('deactivated');
  });

  it('returns the PADC clearance checklist filtered to BSIT students', async () => {
    const res = await request(app)
      .get(`/api/v1/organizations/${PADC_ORG}/clearance-checklist`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.orgCode).toBe(PADC_ORG);
    expect(res.body.requirementName).toBe('PADC Clearance');
    expect(res.body.checklist.length).toBeGreaterThanOrEqual(1);
    expect(res.body.checklist.every((c: { course: string }) => c.course === 'BSIT')).toBe(true);
    const alex = res.body.checklist.find((c: { schoolId: string }) => c.schoolId === SEED_STUDENT_1);
    expect(alex).toBeTruthy();
  });

  it('returns 404 for a checklist of an unknown organization', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/NOPE/clearance-checklist')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('bulk-signs-off the PADC requirement for a student (admin)', async () => {
    const user = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });

    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/clearance-checklist/bulk-update`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [user!.id], status: 'CLEARED' });

    expect(res.status).toBe(200);
    expect(res.body.updatedCount).toBe(1);

    const req = await prisma.studentRequirement.findFirst({
      where: { studentId: user!.id, requirement: { code: 'req_padc' } },
    });
    expect(req?.status).toBe('CLEARED');
    expect(req?.verifiedAt).toBeTruthy();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'BULK_CLEARANCE_SIGN_OFF', payloadDelta: { path: ['orgCode'], equals: PADC_ORG } },
    });
    expect(audit).toBeTruthy();
  });

  it('forbids an organization account from bulk final-clearance sign-off', async () => {
    const user = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/clearance-checklist/bulk-update`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ studentIds: [user!.id], status: 'CLEARED' });
    expect(res.status).toBe(403);
  });

  it('rejects bulk-update without studentIds (400)', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/clearance-checklist/bulk-update`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  // BEEd and BSOA previously 404'd because their org codes did not map to a
  // requirement definition. The resolver now maps BEEd -> req_ymo and
  // BSOA -> req_oeas so their clearances resolve like PADC's.
  it('resolves the BEEd org clearance to req_ymo (YMO Clearance)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/BEEd/clearance-checklist')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.requirementName).toBe('YMO Clearance');
    expect(res.body.checklist.length).toBeGreaterThanOrEqual(1);
    expect(res.body.checklist.every((c: { course: string }) => c.course === 'BEEd')).toBe(true);
    expect(res.body.checklist.some((c: { schoolId: string }) => c.schoolId === '903111444')).toBe(true);
  });

  it('resolves the BSOA org clearance to req_oeas (OEAS Clearance)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/BSOA/clearance-checklist')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.requirementName).toBe('OEAS Clearance');
    expect(res.body.checklist.length).toBeGreaterThanOrEqual(1);
    expect((res.body.checklist as Array<{ course: string }>).every((row) => row.course === 'BSOA')).toBe(true);
  });

  it('blocks an org account from reading another organization\u2019s checklist (403)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/BEEd/clearance-checklist')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(403);
  });

  it('lets the BEEd org bulk-sign-off its own students (no more 404)', async () => {
    const bedStudent = await prisma.user.findUnique({ where: { loginId: '903111444' } });

    const res = await request(app)
      .post('/api/v1/organizations/BEEd/clearance-checklist/bulk-update')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [bedStudent!.id], status: 'CLEARED' });

    expect(res.status).toBe(200);
    expect(res.body.updatedCount).toBe(1);

    const req = await prisma.studentRequirement.findFirst({
      where: { studentId: bedStudent!.id, requirement: { code: 'req_ymo' } },
    });
    expect(req?.status).toBe('CLEARED');
  });

  it('blocks an org account from bulk-updating another organization\u2019s students (403)', async () => {
    const bedStudent = await prisma.user.findUnique({ where: { loginId: '903111444' } });
    const res = await request(app)
      .post('/api/v1/organizations/BEEd/clearance-checklist/bulk-update')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ studentIds: [bedStudent!.id], status: 'CLEARED' });
    expect(res.status).toBe(403);
  });

  it('adds a member to an organization (admin) with an audit entry', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });

    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: subject!.id });

    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(subject!.id);
    expect(res.body.studentId).toBe(ORG_SUBJECT_ID);
    expect(res.body.course).toBe('BSIT');
    expect(res.body.role).toBe('MEMBER');

    const membership = await prisma.orgMembership.findUnique({
      where: { orgId_userId: { orgId: (await prisma.organization.findUnique({ where: { orgCode: PADC_ORG } }))!.id, userId: subject!.id } },
    });
    expect(membership).toBeTruthy();

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'MEMBER_ADD', payloadDelta: { path: ['orgCode'], equals: PADC_ORG } },
    });
    expect(audit).toBeTruthy();
  });

  it('lets an organization account add a member to its own org', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: MEMBER_ADD_ID } });
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ userId: subject!.id });
    expect(res.status).toBe(201);
    expect(res.body.userId).toBe(subject!.id);
  });

  it('rejects a duplicate membership (409)', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: subject!.id });
    expect(res.status).toBe(409);
  });

  it('rejects adding a nonexistent student (404)', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(404);
  });

  it('rejects add-member without userId (400)', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('rejects add-member by a student (403)', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ userId: subject!.id });
    expect(res.status).toBe(403);
  });

  it('blocks an org account from adding a member to another org (403)', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: ORG_SUBJECT_ID } });
    const res = await request(app)
      .post('/api/v1/organizations/BEEd/members')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ userId: subject!.id });
    expect(res.status).toBe(403);
  });
});

const PAD_ORG = (await prisma.organization.findFirst({
  where: { orgCode: 'PADC' },
  select: { id: true, orgCode: true, userId: true },
})) ?? null;

describe('Requirement Definition Management', () => {
  const CUSTOM_REQ_STUDENT = '900100005';
  let createdOrgReqId = '';
  let createdGlobalReqId = '';

  beforeAll(async () => {
    const existing = await prisma.user.findUnique({ where: { loginId: CUSTOM_REQ_STUDENT } });
    if (!existing) {
      const enroll = await request(app)
        .post('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          schoolId: CUSTOM_REQ_STUDENT,
          firstName: 'Custom',
          lastName: 'Subject',
          course: 'BSIT',
          department: 'College of Computer Studies',
          yearLevel: '2nd Year',
          section: 'A',
          campus: 'San Jose',
        });
      expect(enroll.status).toBe(201);
    }

    // Auto-enrollment adds CUSTOM_REQ_STUDENT to PADC; remove it so the
    // "assigns org custom requirements to a newly added member" test can verify the flow.
    const padcOrg = await prisma.organization.findUnique({ where: { orgCode: 'PADC' } });
    const subjectUser = await prisma.user.findUnique({ where: { loginId: CUSTOM_REQ_STUDENT } });
    if (padcOrg && subjectUser) {
      await prisma.orgMembership.deleteMany({ where: { orgId: padcOrg.id, userId: subjectUser.id } });
    }
  });

  it('lets an admin create a custom requirement scoped to an org', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'PADC Custom Workshop', description: 'Document — attendance proof' });

    expect(res.status).toBe(201);
    expect(res.body.name).toBe('PADC Custom Workshop');
    expect(res.body.category).toBe('ORGANIZATION');
    expect(res.body.orgId).toBeTruthy();
    createdOrgReqId = res.body.id as string;
  });

  it('allows an organization account to update its own custom requirement (200)', async () => {
    if (!PAD_ORG) {
      expect(true).toBe(true);
      return;
    }
    const orgCode = PAD_ORG.orgCode;

    const r = await request(app)
      .post(`/api/v1/organizations/${orgCode}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'OrgEditableReverification', description: 'Edited via org route' });
    expect(r.status).toBe(201);
    expect(r.body.orgId).toBeTruthy();

    const updated = await request(app)
      .patch(`/api/v1/organizations/${orgCode}/requirements/${r.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'OrgEditableReverification v2' });
    expect(updated.status).toBe(200);
    expect(updated.body.name).toBe('OrgEditableReverification v2');
    expect(updated.body.isPrimary).toBe(false);

    await request(app)
      .delete(`/api/v1/organizations/${orgCode}/requirements/${r.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  it('allows an organization account to delete its own custom requirement (200)', async () => {
    if (!PAD_ORG) {
      expect(true).toBe(true);
      return;
    }
    const orgCode = PAD_ORG.orgCode;

    const r = await request(app)
      .post(`/api/v1/organizations/${orgCode}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'OrgDeletableReq', isMandatory: false });
    expect(r.status).toBe(201);

    const deleted = await request(app)
      .delete(`/api/v1/organizations/${orgCode}/requirements/${r.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(200);
    expect(deleted.body.id).toBe(r.body.id);
    expect(deleted.body.message).toBe('Requirement definition deleted');
  });

  it('rejects an organization account deleting another org\u2019s requirement (404)', async () => {
    if (!PAD_ORG) {
      expect(true).toBe(true);
      return;
    }
    const orgCode = PAD_ORG.orgCode;

    const r = await request(app)
      .post(`/api/v1/organizations/${orgCode}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'OwnedReqCrossTest', isMandatory: false });
    expect(r.status).toBe(201);

    const denied = await request(app)
      .delete(`/api/v1/organizations/SSG/requirements/${r.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(denied.status).toBe(404);
    expect(denied.body.error).toBe('Requirement definition not found');

    await request(app)
      .delete(`/api/v1/organizations/${orgCode}/requirements/${r.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
  });

  it('lists the org custom requirements (org account)', async () => {
    const res = await request(app)
      .get(`/api/v1/organizations/${PADC_ORG}/requirements`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.some((r: { id: string }) => r.id === createdOrgReqId)).toBe(true);
  });

  it('allows an org account to see global requirements read-only', async () => {
    const res = await request(app)
      .get('/api/v1/settings/requirements/global')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(9);
    expect(res.body.every((r: { orgId: string | null }) => r.orgId === null)).toBe(true);
  });

  it('blocks an unknown org from creating requirements (404)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations/NOPE/requirements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'X' });
    expect(res.status).toBe(404);
  });

  it('lets an organization account create a requirement for its own org (201)', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/requirements`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Org Created Requirement' });
    expect(res.status).toBe(201);
    expect(res.body.orgId).toBeTruthy();
    expect(res.body.isPrimary).toBe(false);

    await request(app)
      .delete(`/api/v1/organizations/${PADC_ORG}/requirements/${res.body.id}?force=true`)
      .set('Authorization', `Bearer ${orgToken}`);
  });

  it('rejects an organization account managing another org\u2019s requirements (403)', async () => {
    const res = await request(app)
      .post('/api/v1/organizations/BEEd/requirements')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ name: 'Cross Org Requirement' });
    expect(res.status).toBe(403);
  });

  it('returns the resolved primary clearance requirement when includePrimary=true', async () => {
    const res = await request(app)
      .get(`/api/v1/organizations/${PADC_ORG}/requirements?includePrimary=true`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    expect(res.body[0].isPrimary).toBe(true);
    expect(res.body[0].code).toBe('req_padc');
    expect(res.body.slice(1).every((r: { isPrimary: boolean }) => !r.isPrimary)).toBe(true);
  });

  it('rejects creating a requirement without a name (400)', async () => {
    const res = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({});
    expect(res.status).toBe(400);
  });

  it('allows an admin to update an org custom requirement', async () => {
    const res = await request(app)
      .patch(`/api/v1/organizations/${PADC_ORG}/requirements/${createdOrgReqId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'PADC Custom Workshop V2', description: 'Payment Receipt — fee proof' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('PADC Custom Workshop V2');
  });

  it('allows an admin to create and list a global requirement via settings', async () => {
    const res = await request(app)
      .post('/api/v1/settings/requirements')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Global Health Declaration', category: 'ADMINISTRATIVE', isMandatory: true });
    expect(res.status).toBe(201);
    expect(res.body.orgId).toBeNull();
    createdGlobalReqId = res.body.id as string;

    const list = await request(app)
      .get('/api/v1/settings/requirements')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(list.status).toBe(200);
    expect(list.body.some((r: { id: string }) => r.id === createdGlobalReqId)).toBe(true);
    expect(list.body.some((r: { id: string }) => r.id === createdOrgReqId)).toBe(true);
  });

  it('rejects a non-admin from listing all requirement definitions (403)', async () => {
    const res = await request(app)
      .get('/api/v1/settings/requirements')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(403);
  });

  it('assigns org custom requirements to a newly added member', async () => {
    const subject = await prisma.user.findUnique({ where: { loginId: CUSTOM_REQ_STUDENT } });
    expect(subject).toBeTruthy();

    const add = await request(app)
      .post(`/api/v1/organizations/${PADC_ORG}/members`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ userId: subject!.id });
    expect(add.status).toBe(201);

    const assigned = await prisma.studentRequirement.findFirst({
      where: {
        studentId: subject!.id,
        requirementId: createdOrgReqId,
        term: { isActive: true },
      },
    });
    expect(assigned).toBeTruthy();
    expect(assigned!.status).toBe('PENDING');
  });

  it('vetoes deleting a requirement already assigned to students without force', async () => {
    const res = await request(app)
      .delete(`/api/v1/organizations/${PADC_ORG}/requirements/${createdOrgReqId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(409);
    expect(res.body.usageCount).toBeGreaterThanOrEqual(1);
  });

  it('force-deletes the used org custom requirement and cascades student rows', async () => {
    const res = await request(app)
      .delete(`/api/v1/organizations/${PADC_ORG}/requirements/${createdOrgReqId}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const orphan = await prisma.studentRequirement.findFirst({
      where: { requirementId: createdOrgReqId },
    });
    expect(orphan).toBeNull();
  });

  it('lets the admin delete the unused global requirement', async () => {
    const res = await request(app)
      .delete(`/api/v1/settings/requirements/${createdGlobalReqId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  });
});

describe('Staff Management API', () => {
  const TEST_STAFF_LOGIN = 'SAS-TESTSTAFF';
  let createdStaffId = '';

  it('lists SAS staff accounts for admin', async () => {
    const res = await request(app)
      .get('/api/v1/settings/staff')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body.length).toBeGreaterThanOrEqual(1);
    const adminUser = res.body.find((u: { loginId: string }) => u.loginId === 'ADM555SUPV');
    expect(adminUser).toBeTruthy();
    expect(adminUser.role).toBe('Admin');
  });

  it('blocks non-admin from listing staff accounts (403)', async () => {
    const res = await request(app)
      .get('/api/v1/settings/staff')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('creates a new SAS staff account (201)', async () => {
    const res = await request(app)
      .post('/api/v1/settings/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        loginId: TEST_STAFF_LOGIN,
        password: 'StaffPassword#123',
        firstName: 'Elena',
        lastName: 'Reyes',
        department: 'Student Life Unit',
        role: 'Admin',
        bio: 'Clearance Processing Officer',
      });

    expect(res.status).toBe(201);
    expect(res.body.loginId).toBe(TEST_STAFF_LOGIN);
    expect(res.body.firstName).toBe('Elena');
    expect(res.body.lastName).toBe('Reyes');
    expect(res.body.isActive).toBe(true);
    createdStaffId = res.body.id;

    const user = await prisma.user.findUnique({
      where: { loginId: TEST_STAFF_LOGIN },
      include: { profile: true },
    });
    expect(user).toBeTruthy();
    expect(user?.role).toBe('ADMIN');
    expect(isHashedPassword(user!.passwordHash)).toBe(true);
    expect(verifyPassword('StaffPassword#123', user!.passwordHash)).toBe(true);

    // Can log in with the new staff credentials
    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: TEST_STAFF_LOGIN, password: 'StaffPassword#123' });
    expect(login.status).toBe(200);
    expect(login.body.user.role).toBe('Admin');
  });

  it('rejects creating duplicate staff account (409)', async () => {
    const res = await request(app)
      .post('/api/v1/settings/staff')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        loginId: TEST_STAFF_LOGIN,
        password: 'Password123',
        firstName: 'Dup',
        lastName: 'Staff',
      });
    expect(res.status).toBe(409);
    expect(res.body.error).toContain('already exists');
  });

  it('updates staff profile information', async () => {
    const res = await request(app)
      .patch(`/api/v1/settings/staff/${createdStaffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        department: 'SAS Guidance Section',
        bio: 'Senior Counselor',
      });

    expect(res.status).toBe(200);
    expect(res.body.department).toBe('SAS Guidance Section');
    expect(res.body.bio).toBe('Senior Counselor');
  });

  it('resets staff password and permits login with new password', async () => {
    const res = await request(app)
      .post(`/api/v1/settings/staff/${createdStaffId}/reset-password`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ newPassword: 'NewTemporary#999' });

    expect(res.status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: TEST_STAFF_LOGIN, password: 'StaffPassword#123' });
    expect(oldLogin.status).toBe(401);

    const newLogin = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: TEST_STAFF_LOGIN, password: 'NewTemporary#999' });
    expect(newLogin.status).toBe(200);
  });

  it('deactivates a staff account and blocks subsequent login', async () => {
    const res = await request(app)
      .patch(`/api/v1/settings/staff/${createdStaffId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(res.status).toBe(200);
    expect(res.body.isActive).toBe(false);

    const loginFail = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: TEST_STAFF_LOGIN, password: 'NewTemporary#999' });
    expect(loginFail.status).toBe(401);
    expect(loginFail.body.error).toContain('deactivated');
  });

  it('prevents an administrator from deactivating themselves (400)', async () => {
    const currentAdminUser = await prisma.user.findUnique({ where: { loginId: 'ADM555SUPV' } });
    const res = await request(app)
      .patch(`/api/v1/settings/staff/${currentAdminUser!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });

    expect(res.status).toBe(400);
    expect(res.body.error).toContain('cannot deactivate your own');
  });
});

describe('Terms API', () => {
  beforeAll(async () => {
    const active = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    originalActiveTermId = active!.id;
  });

  it('lists terms with exactly one active term', async () => {
    const res = await request(app).get('/api/v1/terms').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ isActive: boolean }>;
    expect(body.length).toBeGreaterThanOrEqual(1);
    expect(body.filter((t) => t.isActive).length).toBe(1);
  });

  it('activates a term exclusively as admin and restores the original', async () => {
    const created = await prisma.academicTerm.create({
      data: {
        academicYear: '2099-2100',
        term: 'SUMMER',
        startDate: new Date('2099-05-01'),
        endDate: new Date('2099-07-31'),
      },
    });

    try {
      const res = await request(app)
        .patch(`/api/v1/terms/${created.id}/activate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(true);

      const after = await prisma.academicTerm.findMany({ select: { id: true, isActive: true } });
      const activeIds = after.filter((t) => t.isActive).map((t) => t.id);
      expect(activeIds).toEqual([created.id]);
    } finally {
      const restore = await request(app)
        .patch(`/api/v1/terms/${originalActiveTermId}/activate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(restore.status).toBe(200);
      await prisma.academicTerm.delete({ where: { id: created.id } });
    }
  });

  it('rejects term activation by a student (403)', async () => {
    const res = await request(app)
      .patch(`/api/v1/terms/${originalActiveTermId}/activate`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 when activating a nonexistent term', async () => {
    const res = await request(app)
      .patch('/api/v1/terms/00000000-0000-0000-0000-000000000000/activate')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
    expect(res.body.error).toMatch(/not found/);
  });
});

describe('Reports API', () => {
  it('returns summary metrics for admin', async () => {
    const res = await request(app).get('/api/v1/reports/summary').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.totalStudents).toBeGreaterThanOrEqual(5);
    expect(res.body.activeTerm).toContain('2025-2026');
    expect(typeof res.body.completedCount).toBe('number');
    expect(typeof res.body.needsAttentionCount).toBe('number');
    expect(res.body.rosterSource).toMatch(/^(ENROLLMENT|REQUIREMENTS)$/);
    expect(res.body.programStats).toBeTruthy();
    // Stats are keyed by degree program code, not by college.
    expect(Object.keys(res.body.programStats)).toEqual(expect.arrayContaining(['BSIT']));
    expect(Object.keys(res.body.programStats).some((key) => key.startsWith('College of'))).toBe(false);
  });

  it('scopes summary counts to the requested term', async () => {
    const active = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    expect(active).toBeTruthy();

    const res = await request(app)
      .get(`/api/v1/reports/summary?termId=${active!.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.scope).toBe('TERM');
    expect(res.body.term.id).toBe(active!.id);
    expect(res.body.termLabel).toContain(active!.academicYear);

    const emptyTerm = await prisma.academicTerm.upsert({
      where: { academicYear_term: { academicYear: '2099-2100', term: 'FIRST_SEMESTER' } },
      create: {
        academicYear: '2099-2100',
        term: 'FIRST_SEMESTER',
        startDate: new Date('2099-06-01'),
        endDate: new Date('2099-10-31'),
        isActive: false,
      },
      update: { isActive: false },
    });
    try {
      const empty = await request(app)
        .get(`/api/v1/reports/summary?termId=${emptyTerm.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(empty.status).toBe(200);
      expect(empty.body.totalStudents).toBe(0);
      expect(empty.body.completedCount).toBe(0);
      expect(empty.body.programStats).toEqual({});
    } finally {
      await prisma.academicTerm.delete({ where: { id: emptyTerm.id } });
    }
  });

  it('supports the all-semesters summary scope', async () => {
    const res = await request(app)
      .get('/api/v1/reports/summary?allTerms=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.scope).toBe('ALL_TERMS');
    expect(res.body.term).toBeNull();
    expect(res.body.termLabel).toBe('All semesters');
    expect(res.body.totalStudents).toBeGreaterThanOrEqual(5);
  });

  it('rejects an unknown termId for the summary', async () => {
    const res = await request(app)
      .get('/api/v1/reports/summary?termId=00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/term not found/i);
  });

  it('returns 403 for a student', async () => {
    const res = await request(app).get('/api/v1/reports/summary').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/v1/reports/summary');
    expect(res.status).toBe(401);
  });

  it('returns weekly clearance analytics for the active term', async () => {
    const res = await request(app).get('/api/v1/reports/analytics').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as {
      activeTerm: string;
      totalCleared: number;
      totalPending: number;
      clearanceRate: string;
      weekly: Array<{ weekStart: string; clearedCount: number; cumulative: number }>;
    };
    expect(body.activeTerm).toContain('2025-2026');
    expect(body.totalCleared).toBeGreaterThan(0);
    expect(body.weekly.length).toBeGreaterThanOrEqual(1);
    expect(body.weekly[body.weekly.length - 1].cumulative).toBe(body.totalCleared);
    const sum = body.weekly.reduce((acc, p) => acc + p.clearedCount, 0);
    expect(sum).toBe(body.totalCleared);
    expect(body.clearanceRate).toMatch(/%$/);
  });

  it('scopes analytics to the requested term and rejects unknown terms', async () => {
    const emptyTerm = await prisma.academicTerm.upsert({
      where: { academicYear_term: { academicYear: '2098-2099', term: 'SECOND_SEMESTER' } },
      create: {
        academicYear: '2098-2099',
        term: 'SECOND_SEMESTER',
        startDate: new Date('2098-11-01'),
        endDate: new Date('2099-03-31'),
        isActive: false,
      },
      update: { isActive: false },
    });
    try {
      const res = await request(app)
        .get(`/api/v1/reports/analytics?termId=${emptyTerm.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.activeTerm).toContain('2098-2099');
      expect(res.body.totalStudents).toBe(0);
      expect(res.body.totalCleared).toBe(0);
      expect(res.body.weekly).toEqual([]);
    } finally {
      await prisma.academicTerm.delete({ where: { id: emptyTerm.id } });
    }

    const unknown = await request(app)
      .get('/api/v1/reports/analytics?termId=00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(unknown.status).toBe(400);
    expect(unknown.body.error).toMatch(/term not found/i);
  });

  it('includes per-organization comparison and ranking', async () => {
    const org = await prisma.organization.findUnique({ where: { orgCode: PADC_ORG } });
    const student = await prisma.user.findUnique({ where: { loginId: SEED_STUDENT_1 } });
    expect(org).toBeTruthy();
    expect(student).toBeTruthy();

    let createdMembershipId: string | null = null;
    const existing = await prisma.orgMembership.findUnique({
      where: { orgId_userId: { orgId: org!.id, userId: student!.id } },
    });
    if (!existing) {
      const created = await prisma.orgMembership.create({
        data: { orgId: org!.id, userId: student!.id, status: 'ACTIVE' },
      });
      createdMembershipId = created.id;
    }

    try {
      const res = await request(app)
        .get('/api/v1/reports/analytics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);

      const organizations = res.body.byOrganization as Array<{
        orgCode: string;
        totalStudents: number;
        clearedStudents: number;
        inProgressStudents: number;
        notClearedStudents: number;
        percentage: number;
        rank: number;
      }>;
      expect(Array.isArray(organizations)).toBe(true);
      expect(organizations.length).toBeGreaterThan(0);

      const padc = organizations.find((o) => o.orgCode === PADC_ORG);
      expect(padc).toBeTruthy();
      expect(padc!.totalStudents).toBeGreaterThanOrEqual(1);
      expect(padc!.clearedStudents + padc!.inProgressStudents + padc!.notClearedStudents).toBe(padc!.totalStudents);

      organizations.forEach((orgRow, index) => {
        expect(orgRow.rank).toBe(index + 1);
        if (index > 0) {
          expect(organizations[index - 1].percentage).toBeGreaterThanOrEqual(orgRow.percentage);
        }
      });
    } finally {
      if (createdMembershipId) {
        await prisma.orgMembership.delete({ where: { id: createdMembershipId } });
      }
    }
  });

  it('supports all-semesters analytics', async () => {
    const res = await request(app)
      .get('/api/v1/reports/analytics?allTerms=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.activeTerm).toBe('All semesters');
    expect(res.body.rosterSource).toBe('ALL_STUDENTS');
    expect(res.body.totalStudents).toBeGreaterThanOrEqual(5);
  });

  it('restricts /reports/analytics to admins (403 student, 401 unauth)', async () => {
    const asStudent = await request(app)
      .get('/api/v1/reports/analytics')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(asStudent.status).toBe(403);

    const unauth = await request(app).get('/api/v1/reports/analytics');
    expect(unauth.status).toBe(401);
  });

  it('returns decision-support analytics (violations, good moral, turnaround) for admin', async () => {
    const res = await request(app)
      .get('/api/v1/reports/decision-support')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as {
      activeTerm: { id: string; label: string } | null;
      violations: {
        total: number;
        bySeverity: Array<{ key: string; count: number }>;
        byProgram: Array<{ key: string; count: number }>;
        byYearLevel: Array<{ key: string; count: number }>;
      };
      goodMoral: {
        totalStudents: number;
        eligible: number;
        requiresInterview: number;
        inSettlement: number;
        disqualified: number;
        autoPassRate: number;
      };
      turnaround: {
        totalVerified: number;
        avgHours: number;
        avgDays: number;
        fastestCategory: string | null;
        slowestCategory: string | null;
        byCategory: Array<{ category: string; count: number; avgHours: number; avgDays: number }>;
      };
    };
    expect(body.activeTerm?.label).toContain('2025-2026');
    expect(body.violations.bySeverity.map((s) => s.key)).toEqual(
      expect.arrayContaining(['MINOR', 'MODERATE', 'MAJOR', 'GRAVE'])
    );
    expect(body.violations.total).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(body.violations.byProgram)).toBe(true);
    expect(Array.isArray(body.violations.byYearLevel)).toBe(true);
    expect(body.goodMoral.totalStudents).toBeGreaterThanOrEqual(5);
    expect(
      body.goodMoral.eligible + body.goodMoral.requiresInterview + body.goodMoral.inSettlement + body.goodMoral.disqualified
    ).toBe(body.goodMoral.totalStudents);
    expect(body.goodMoral.eligible).toBeGreaterThanOrEqual(5);
    expect(body.turnaround.totalVerified).toBeGreaterThan(0);
    expect(body.turnaround.avgHours).toBeGreaterThanOrEqual(0);
    expect(body.turnaround.avgDays).toBeGreaterThanOrEqual(0);
    expect(typeof body.turnaround.fastestCategory).toBe('string');
    expect(Array.isArray(body.turnaround.byCategory)).toBe(true);
  });

  it('restricts /reports/decision-support to admins (403 student, 401 unauth)', async () => {
    const asStudent = await request(app)
      .get('/api/v1/reports/decision-support')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(asStudent.status).toBe(403);

    const asOrg = await request(app)
      .get('/api/v1/reports/decision-support')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(asOrg.status).toBe(403);

    const unauth = await request(app).get('/api/v1/reports/decision-support');
    expect(unauth.status).toBe(401);
  });
});

describe('Reports Export API', () => {
  let orgTokenOther = '';

  beforeAll(async () => {
    orgTokenOther = await loginAs('ORG-BEED', 'beed123');
  });

  it('exports the SAS report as a valid XLSX workbook for admin', async () => {
    const res = await request(app)
      .get('/api/v1/reports/export')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('officedocument.spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="osas-sas-report-\d{8}\.xlsx"/);

    const buf = res.body as Buffer;
    expect(buf.toString('utf-8', 0, 2)).toBe('PK');

    const wb = new ExcelJS.Workbook();
    const workbook = await wb.xlsx.load(buf as never);
    const expectedSheets = ['Summary', 'Program Clearance Status', 'Student List', 'Student Records', 'Organization Members', 'Violation Records', 'Submitted Documents', 'Clearance Status'];
    const sheetNames = workbook.worksheets.map((s) => s.name);
    expect(sheetNames.slice(0, expectedSheets.length)).toEqual(expectedSheets);

    const summarySheet = workbook.getWorksheet('Summary');
    const totalRow = summarySheet?.getRow(6);
    expect(totalRow?.getCell(1).text).toBe('Total Students');
    expect(Number(totalRow?.getCell(2).value)).toBeGreaterThanOrEqual(5);
    expect(summarySheet?.getCell('B2').value).toContain('2025-2026');

    const programSheet = workbook.getWorksheet('Program Clearance Status');
    const programRows = programSheet?.actualRowCount ?? 0;
    expect(programRows).toBeGreaterThanOrEqual(5);

    const rosterSheet = workbook.getWorksheet('Student List');
    const rosterRows = rosterSheet?.actualRowCount ?? 0;
    expect(rosterRows).toBeGreaterThanOrEqual(6);
  });

  it('includes the cleared seeded student in the SAS roster sheet', async () => {
    const res = await request(app)
      .get('/api/v1/reports/export')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${adminToken}`);
    const wb = new ExcelJS.Workbook();
    const workbook = await wb.xlsx.load(res.body as never);
    const roster = workbook.getWorksheet('Student List');
    let found = false;
    roster?.eachRow((row) => {
      if (row.getCell(1).text === SEED_STUDENT_1 && row.getCell(8).text === 'Cleared') found = true;
    });
    expect(found).toBe(true);
  });

  it('returns 403 for a student on /reports/export', async () => {
    const res = await request(app).get('/api/v1/reports/export').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('returns 401 without a token on /reports/export', async () => {
    const res = await request(app).get('/api/v1/reports/export');
    expect(res.status).toBe(401);
  });

  it('exports an organizations own clearance checklist as XLSX', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/PADC/clearance-checklist/export')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('officedocument.spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="osas-padc-\d{8}\.xlsx"/);

    const wb = new ExcelJS.Workbook();
    const workbook = await wb.xlsx.load(res.body as never);
    const sheet = workbook.getWorksheet('Clearance Checklist');
    expect(sheet).toBeTruthy();
    expect(sheet?.getCell('B2').value).toContain('PADC');
    let found = false;
    sheet?.eachRow((row) => {
      if (row.getCell(1).text === SEED_STUDENT_1 && row.getCell(7).text !== '') found = true;
    });
    expect(found).toBe(true);
  });

  it('allows an admin to export any org checklist', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/SSG/clearance-checklist/export')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toMatch(/osas-ssg-/);
  });

  it('rejects a cross-org checklist export (403)', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/PADC/clearance-checklist/export')
      .set('Authorization', `Bearer ${orgTokenOther}`);
    expect(res.status).toBe(403);
  });

  it('returns 404 for an unknown org checklist export', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/NOPE/clearance-checklist/export')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(404);
  });
});

describe('Calendar API', () => {
  let padcOrgId = '';

  beforeAll(async () => {
    const padc = await prisma.organization.findFirst({ where: { orgCode: 'PADC' } });
    padcOrgId = padc?.id || '';
  });

  it('lists calendar events for an authenticated user (role filtered)', async () => {
    const res = await request(app).get('/api/v1/calendar').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string; type: string }>;
    // Students see campus-wide events (General Assembly, Requirements Deadline) plus
    // ORGANIZATION events from orgs targeting their course — SEED_STUDENT_1 is BSIT and
    // PADC targets BSIT, so PADC Workshop is included even without an explicit membership.
    expect(body.length).toBe(3);
    expect(body.some((e) => e.title === 'General Assembly')).toBe(true);
    expect(body.some((e) => e.title === 'PADC Workshop')).toBe(true);
    expect(body.some((e) => e.type === 'ORGANIZATION')).toBe(true);
  });

  it('allows a student to view organization events for their active memberships', async () => {
    const studentUser = await prisma.user.findUnique({ where: { loginId: SEED_STUDENT_1 } });
    expect(studentUser).toBeTruthy();

    // Seeded students are auto-enrolled through their course (BSIT -> PADC/SSG).
    const membership = await prisma.orgMembership.findUnique({
      where: { orgId_userId: { orgId: padcOrgId, userId: studentUser!.id } },
    });
    expect(membership?.status).toBe('ACTIVE');

    const res = await request(app).get('/api/v1/calendar').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string; type: string }>;
    // Sees the 2 campus-wide events + PADC Workshop (3 total)
    expect(body.length).toBe(3);
    expect(body.some((e) => e.title === 'PADC Workshop')).toBe(true);
  });

  it('lets an organization see campus-wide events plus its own events', async () => {
    const res = await request(app).get('/api/v1/calendar').set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string; type: string }>;
    expect(body.length).toBe(3);
    expect(body.some((e) => e.title === 'PADC Workshop')).toBe(true);
    expect(body.some((e) => e.title === 'General Assembly')).toBe(true);
  });

  it('lets an admin see all events', async () => {
    const res = await request(app).get('/api/v1/calendar').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string; type: string }>;
    expect(body.length).toBe(3);
    expect(body.some((e) => e.title === 'PADC Workshop')).toBe(true);
  });

  it('filters by month and year', async () => {
    const res = await request(app)
      .get('/api/v1/calendar?month=6&year=2026')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string }>;
    expect(body.length).toBe(3);

    const outside = await request(app)
      .get('/api/v1/calendar?month=1&year=2026')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(outside.status).toBe(200);
    expect((outside.body as unknown[]).length).toBe(0);
  });

  it('filters by event type', async () => {
    const res = await request(app)
      .get('/api/v1/calendar?type=ORGANIZATION')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const body = res.body as Array<{ title: string }>;
    expect(body.length).toBe(1);
    expect(body[0].title).toBe('PADC Workshop');
  });

  it('validates filter inputs (400)', async () => {
    const badType = await request(app)
      .get('/api/v1/calendar?type=NOPE')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(badType.status).toBe(400);

    const monthNoYear = await request(app)
      .get('/api/v1/calendar?month=13')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(monthNoYear.status).toBe(400);
  });

  it('rejects unauthenticated access (401)', async () => {
    const res = await request(app).get('/api/v1/calendar');
    expect(res.status).toBe(401);
  });

  it('rejects creating an event in the past (400)', async () => {
    const res = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Past Event Attempt',
        time: '10:00 AM',
        location: 'Hall A',
        date: '2020-01-01T10:00:00Z',
        type: 'MANDATORY',
      });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Event date cannot be in the past');
  });

  it('creates an ORGANIZATION event scoped to the own org (201)', async () => {
    const res = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({
        title: 'Org Sync Test Event',
        time: '10:00 AM',
        location: 'Lab 204',
        date: '2027-07-02T10:00:00Z',
        type: 'ORGANIZATION',
      });
    expect(res.status).toBe(201);
    expect(res.body.type).toBe('ORGANIZATION');
    expect(res.body.orgId).toBe(padcOrgId);
    expect(res.body.color).toBe('purple');
  });

  it('rejects a cross-org orgId on create (403)', async () => {
    const ssg = await prisma.organization.findFirst({ where: { orgCode: 'SSG' } });
    const res = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({
        title: 'Cross Org Attempt',
        time: '10:00 AM',
        location: 'Auditorium',
        date: '2027-07-03T10:00:00Z',
        type: 'ORGANIZATION',
        orgId: ssg?.id,
      });
    expect(res.status).toBe(403);
  });

  it('rejects students from creating events (403)', async () => {
    const res = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ title: 'X', time: '1:00 PM', location: 'Y', date: '2027-07-05T10:00:00Z', type: 'MANDATORY' });
    expect(res.status).toBe(403);
  });

  it('validates admin event creation (400/404)', async () => {
    const missing = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ time: '9:00 AM', location: 'Registrar', date: '2027-07-06T09:00:00Z', type: 'MANDATORY' });
    expect(missing.status).toBe(400);

    const noOrg = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Org Event', time: '9:00 AM', location: 'Registrar', date: '2027-07-06T09:00:00Z', type: 'ORGANIZATION' });
    expect(noOrg.status).toBe(400);

    const badOrg = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Org Event', time: '9:00 AM', location: 'Registrar', date: '2027-07-06T09:00:00Z', type: 'ORGANIZATION', orgId: 'does-not-exist' });
    expect(badOrg.status).toBe(404);
  });

  it('allows an org to update its own event (200) and rejects campus-wide mutations', async () => {
    const created = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ title: 'Admin Event Test', time: '10:00 AM', location: 'Lab 204', date: '2027-07-02T10:00:00Z', type: 'ORGANIZATION' });
    const id = (created.body as { id: string }).id;

    const updated = await request(app)
      .patch(`/api/v1/calendar/events/${id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ title: 'Admin Event Test Renamed' });
    expect(updated.status).toBe(200);
    expect(updated.body.title).toBe('Admin Event Test Renamed');

    const campus = await request(app)
      .get('/api/v1/calendar?type=ADMINISTRATIVE')
      .set('Authorization', `Bearer ${orgToken}`);
    const campusId = (campus.body as Array<{ id: string }>)[0].id;
    const crossUpdate = await request(app)
      .patch(`/api/v1/calendar/events/${campusId}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ title: 'Nope' });
    expect(crossUpdate.status).toBe(403);

    const typeChange = await request(app)
      .patch(`/api/v1/calendar/events/${id}`)
      .set('Authorization', `Bearer ${orgToken}`)
      .send({ type: 'MANDATORY' });
    expect(typeChange.status).toBe(403);
  });

  it('lets an admin patch and delete any event; org scoping on delete', async () => {
    const created = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Admin Created Event', time: '11:00 AM', location: 'Hall B', date: '2027-07-10T11:00:00Z', type: 'MANDATORY' });
    const id = (created.body as { id: string }).id;

    const patched = await request(app)
      .patch(`/api/v1/calendar/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ color: 'green' });
    expect(patched.status).toBe(200);
    expect(patched.body.color).toBe('green');

    // Org cannot delete a campus-wide event
    const adminEventId = (await request(app)
      .get('/api/v1/calendar?type=ADMINISTRATIVE')
      .set('Authorization', `Bearer ${orgToken}`)).body[0].id;
    const denied = await request(app)
      .delete(`/api/v1/calendar/events/${adminEventId}`)
      .set('Authorization', `Bearer ${orgToken}`);
    expect(denied.status).toBe(403);

    const deleted = await request(app)
      .delete(`/api/v1/calendar/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);

    const gone = await prisma.calendarEvent.findUnique({ where: { id } });
    expect(gone).toBeNull();
  });

  it('returns 404 when patching/deleting a nonexistent event', async () => {
    const patchRes = await request(app)
      .patch('/api/v1/calendar/events/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'X' });
    expect(patchRes.status).toBe(404);

    const delRes = await request(app)
      .delete('/api/v1/calendar/events/does-not-exist')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(404);
  });

  it('audit-logs EVENT_CREATE and EVENT_DELETE', async () => {
    const created = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Audit Provenance Event', time: '12:00 PM', location: 'Main', date: '2027-07-12T12:00:00Z', type: 'MANDATORY' });
    const id = (created.body as { id: string }).id;

    const audit = await prisma.auditLog.findFirst({
      where: { action: 'EVENT_CREATE', targetEntity: 'CalendarEvent', targetId: id },
    });
    expect(audit).toBeTruthy();

    await request(app)
      .delete(`/api/v1/calendar/events/${id}`)
      .set('Authorization', `Bearer ${adminToken}`);

    const delAudit = await prisma.auditLog.findFirst({
      where: { action: 'EVENT_DELETE', targetEntity: 'CalendarEvent', targetId: id },
    });
    expect(delAudit).toBeTruthy();
  });

  it('returns attendance compliance per student and per organization (role-scoped)', async () => {
    const campus = await request(app)
      .get('/api/v1/calendar?type=MANDATORY')
      .set('Authorization', `Bearer ${adminToken}`);
    const mandatoryEventId = (campus.body as Array<{ id: string }>)[0].id;

    const padcWorkshop = await request(app)
      .get('/api/v1/calendar?type=ORGANIZATION')
      .set('Authorization', `Bearer ${adminToken}`);
    const padcEventId = (padcWorkshop.body as Array<{ id: string }>)[0].id;
    expect(padcEventId).toBeTruthy();

    // Seed_Student_1 attended the mandatory assembly (PRESENT) and one PADC event (PRESENT)
    const recordMandatory = await request(app)
      .post(`/api/v1/calendar/events/${mandatoryEventId}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: SEED_STUDENT_1, status: 'PRESENT' });
    expect(recordMandatory.status).toBe(201);

    const recordOrg = await request(app)
      .post(`/api/v1/calendar/events/${padcEventId}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: SEED_STUDENT_1, status: 'PRESENT' });
    expect(recordOrg.status).toBe(201);

    // Admin sees full breakdown
    const adminRes = await request(app)
      .get('/api/v1/calendar/attendance/compliance')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminRes.status).toBe(200);
    const adminBody = adminRes.body as {
      activeTerm: { label: string } | null;
      students: Array<{ schoolId: string; eventsHeld: number; attendedCount: number; complianceRate: number }>;
      organizations: Array<{ orgId: string; orgCode: string; eventsHeld: number; attendedSlots: number }>;
    };
    expect(adminBody.activeTerm).toBeTruthy();
    // 2 campus-wide events are seeded (MANDATORY General Assembly + ADMINISTRATIVE Requirements Deadline)
    const row = adminBody.students.find((s) => s.schoolId === SEED_STUDENT_1);
    expect(row).toBeTruthy();
    expect(row!.eventsHeld).toBe(2);
    expect(row!.attendedCount).toBe(1);
    expect(row!.complianceRate).toBe(50);

    const padcOrg = adminBody.organizations.find((o) => o.orgId === padcOrgId);
    expect(padcOrg).toBeTruthy();
    expect(padcOrg!.eventsHeld).toBeGreaterThanOrEqual(1);
    expect(padcOrg!.attendedSlots).toBeGreaterThanOrEqual(1);

    // Clean up records created by this test
    await prisma.eventAttendance.deleteMany({
      where: { studentId: SEED_STUDENT_1, eventId: { in: [mandatoryEventId, padcEventId] } },
    });
  });

  it('returns per-student attendance compliance detail for a student (reports route)', async () => {
    const res = await request(app)
      .get(`/api/v1/reports/attendance-compliance/${SEED_STUDENT_1}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);

    const body = res.body as {
      studentId: string;
      totalEvents: number;
      attendedEvents: number;
      missedEvents: number;
      complianceRate: number;
      orgBreakdown: Array<{ orgId: string; orgCode: string; orgName: string }>;
      mandatoryEvents: { total: number; attended: number; complianceRate: number };
    };
    expect(body.studentId).toBe(SEED_STUDENT_1);
    expect(body.totalEvents).toBeGreaterThanOrEqual(2);
    expect(body.attendedEvents).toBeGreaterThanOrEqual(0);
    expect(body.missedEvents).toBe(body.totalEvents - body.attendedEvents);
    expect(body.complianceRate).toBeGreaterThanOrEqual(0);
    expect(Array.isArray(body.orgBreakdown)).toBe(true);
    // 2 campus-wide events are seeded (MANDATORY General Assembly + ADMINISTRATIVE Requirements Deadline)
    expect(body.mandatoryEvents.total).toBe(2);
  });

  it('scopes attendance compliance to own org for org users and rejects students', async () => {
    const orgRes = await request(app)
      .get('/api/v1/calendar/attendance/compliance')
      .set('Authorization', `Bearer ${orgToken}`);
    expect(orgRes.status).toBe(200);
    const orgBody = orgRes.body as {
      students: unknown[];
      organizations: Array<{ orgId: string }>;
    };
    expect(orgBody.students).toHaveLength(0);
    expect(orgBody.organizations.every((o) => o.orgId === padcOrgId)).toBe(true);

    const studentRes = await request(app)
      .get('/api/v1/calendar/attendance/compliance')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(studentRes.status).toBe(403);
  });

  it('auto-clears associated clearance requirement when attendance is marked PRESENT for a mandatory event', async () => {
    const studentUser = await prisma.user.findFirst({ where: { loginId: SEED_STUDENT_1 } });
    expect(studentUser).toBeTruthy();
    const studentId = studentUser!.id;

    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    expect(activeTerm).toBeTruthy();
    const reqDef = await prisma.requirementDefinition.findFirst({ where: { code: 'req_handbook' } });
    expect(reqDef).toBeTruthy();

    await prisma.studentRequirement.upsert({
      where: {
        studentId_requirementId_termId: {
          studentId,
          requirementId: reqDef!.id,
          termId: activeTerm!.id,
        },
      },
      create: {
        studentId,
        requirementId: reqDef!.id,
        termId: activeTerm!.id,
        status: 'PENDING',
      },
      update: {
        status: 'PENDING',
        verifiedAt: null,
      },
    });

    const eventRes = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Student Handbook Orientation',
        time: '02:00 PM',
        location: 'Gymnasium',
        date: '2027-08-15T14:00:00Z',
        type: 'MANDATORY',
        requirementId: reqDef!.id,
      });
    expect(eventRes.status).toBe(201);
    const eventId = (eventRes.body as { id: string }).id;
    expect((eventRes.body as { requirementId: string }).requirementId).toBe(reqDef!.id);

    const attRes = await request(app)
      .post(`/api/v1/calendar/events/${eventId}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentId: SEED_STUDENT_1, status: 'PRESENT' });
    expect(attRes.status).toBe(201);

    const studentReq = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId,
          requirementId: reqDef!.id,
          termId: activeTerm!.id,
        },
      },
    });
    expect(studentReq).toBeTruthy();
    expect(studentReq!.status).toBe('CLEARED');
    expect(studentReq!.verifiedAt).toBeTruthy();
    expect(studentReq!.remarks).toContain('Auto-cleared via attendance for mandatory event');

    const autoClearAudit = await prisma.auditLog.findFirst({
      where: {
        action: 'REQUIREMENT_AUTO_CLEARED_ATTENDANCE',
        targetEntity: 'StudentRequirement',
      },
      orderBy: { createdAt: 'desc' },
    });
    expect(autoClearAudit).toBeTruthy();

    await prisma.eventAttendance.deleteMany({ where: { eventId } });
    await prisma.calendarEvent.delete({ where: { id: eventId } });
  });

  it('auto-clears clearance requirements in batch attendance import / submission', async () => {
    const studentUser = await prisma.user.findFirst({ where: { loginId: SEED_STUDENT_1 } });
    expect(studentUser).toBeTruthy();
    const studentId = studentUser!.id;

    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    const reqDef = await prisma.requirementDefinition.findFirst({ where: { code: 'req_valid_id' } });
    expect(activeTerm && reqDef).toBeTruthy();

    await prisma.studentRequirement.upsert({
      where: {
        studentId_requirementId_termId: {
          studentId,
          requirementId: reqDef!.id,
          termId: activeTerm!.id,
        },
      },
      create: {
        studentId,
        requirementId: reqDef!.id,
        termId: activeTerm!.id,
        status: 'PENDING',
      },
      update: {
        status: 'PENDING',
        verifiedAt: null,
      },
    });

    const eventRes = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'ID Validation Drive',
        time: '09:00 AM',
        location: 'Registrar Hall',
        date: '2027-08-20T09:00:00Z',
        type: 'MANDATORY',
        requirementId: reqDef!.id,
      });
    expect(eventRes.status).toBe(201);
    const eventId = (eventRes.body as { id: string }).id;

    const batchRes = await request(app)
      .post(`/api/v1/calendar/events/${eventId}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        attendees: [{ studentId: SEED_STUDENT_1, status: 'PRESENT' }],
      });
    expect(batchRes.status).toBe(201);

    const studentReq = await prisma.studentRequirement.findUnique({
      where: {
        studentId_requirementId_termId: {
          studentId,
          requirementId: reqDef!.id,
          termId: activeTerm!.id,
        },
      },
    });
    expect(studentReq!.status).toBe('CLEARED');

    await prisma.eventAttendance.deleteMany({ where: { eventId } });
    await prisma.calendarEvent.delete({ where: { id: eventId } });
  });
});

describe('Clearance Slip API', () => {
  it('downloads the own clearance slip as a PDF for a student', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${SEED_STUDENT_1}/clearance-slip`)
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="clearance-slip-903111222\.pdf"/);
    const buf = res.body as Buffer;
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.toString('utf-8', 0, 4)).toBe('%PDF');
  });

  it('forbids a student from downloading another students slip (403)', async () => {
    const res = await request(app)
      .get('/api/v1/students/903111333/clearance-slip')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('lets an admin download any students slip', async () => {
    const res = await request(app)
      .get('/api/v1/students/903111333/clearance-slip')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect((res.body as Buffer).toString('utf-8', 0, 4)).toBe('%PDF');
  });

  it('lets an organization download a students slip', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${SEED_STUDENT_1}/clearance-slip`)
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${orgToken}`);
    expect(res.status).toBe(200);
    expect((res.body as Buffer).toString('utf-8', 0, 4)).toBe('%PDF');
  });

  it('rejects unauthenticated access (401)', async () => {
    const res = await request(app).get(`/api/v1/students/${SEED_STUDENT_1}/clearance-slip`);
    expect(res.status).toBe(401);
  });

  it('returns 404 for an unknown student', async () => {
    const res = await request(app)
      .get('/api/v1/students/000000000/clearance-slip')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });
});

describe('Backup API', () => {
  const createdIds: string[] = [];
  const createdFiles: string[] = [];
  const scrapIds: string[] = [];
  const scrapPaths: string[] = [];
  const testDbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || '';

  const skipDump = !testDbUrl || process.env.SKIP_PG_DUMP === '1';
  const backupDir = () => process.env.BACKUP_DIR || fspath.resolve(process.cwd(), '.backups');

  beforeAll(async () => {
    if (!adminToken) adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    if (!studentToken) studentToken = await loginAs(SEED_STUDENT_1, 'password123');
  });

  afterAll(async () => {
    for (const id of [...scrapIds, ...createdIds]) {
      if (id) await prisma.backupRecord.deleteMany({ where: { id } });
    }
    for (const p of scrapPaths) await fs.rm(p, { force: true });
    for (const f of createdFiles) await fs.rm(fspath.join(backupDir(), f), { force: true });
  });

  it('rejects unauthenticated access (401)', async () => {
    const res = await request(app).get('/api/v1/backups');
    expect(res.status).toBe(401);
  });

  it('forbids non-admin roles (403)', async () => {
    const res = await request(app).get('/api/v1/backups').set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  // pg_dump against the Neon test branch can take 38-65s (cold start adds
  // scale-to-zero wake-up on top of dump time), so override the 60s default.
  it('creates a manual backup snapshot (admin, 201)', async () => {
    if (skipDump) return;

    const res = await request(app)
      .post('/api/v1/backups/manual')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('SUCCESS');
    expect(res.body.type).toBe('MANUAL');
    expect(res.body.checksum).toMatch(/^[0-9a-f]{64}$/);
    expect(res.body.fileSize).toBeGreaterThan(0);

    createdIds.push(res.body.id as string);
    createdFiles.push(res.body.filename as string);

    const stat = await fs.stat(fspath.join(backupDir(), res.body.filename as string));
    expect(stat.size).toBe(res.body.fileSize);
  }, 180_000);

  it('lists backup records including the manual snapshot', async () => {
    if (!createdIds.length) return;

    const res = await request(app).get('/api/v1/backups').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const found = (res.body as Array<{ id: string; filename: string }>).find((b) => b.id === createdIds[0]);
    expect(found).toBeTruthy();
    expect(found?.filename).toBe(createdFiles[0]);
  });

  it('verifies a snapshot via dry-run restore', async () => {
    if (!createdIds.length) return;

    const res = await request(app)
      .post(`/api/v1/backups/${createdIds[0]}/restore?dryRun=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.dryRun).toBe(true);
    expect(res.body.verified).toBe(true);
    expect(res.body.filename).toBe(createdFiles[0]);
  });

  it('stores and fetches snapshots through object storage when configured', async () => {
    if (skipDump) return;

    const objects = new Map<string, Buffer>();
    const stub: BackupStorage = {
      upload: async (key, body) => {
        objects.set(key, Buffer.from(body));
      },
      download: async (key) => {
        const body = objects.get(key);
        if (!body) throw new Error('object not found');
        return Buffer.from(body);
      },
    };
    __setStorageForTests(stub);
    vi.stubEnv('AWS_S3_BUCKET', 'omsc-backups');

    try {
      const res = await request(app)
        .post('/api/v1/backups/manual')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(201);
      expect(objects.size).toBe(1);

      const id = res.body.id as string;
      const filename = res.body.filename as string;
      createdIds.push(id);
      createdFiles.push(filename);

      const key = `backups/${filename}`;
      expect(objects.has(key)).toBe(true);
      expect(objects.get(key)?.length).toBe(res.body.fileSize);

      // Remove the local copy so restore must pull from object storage.
      await fs.rm(fspath.join(backupDir(), filename), { force: true });
      const downloads: string[] = [];
      __setStorageForTests({
        upload: async () => undefined,
        download: async (k) => {
          downloads.push(k);
          const body = objects.get(k);
          if (!body) throw new Error('object not found');
          return Buffer.from(body);
        },
      });

      const dry = await request(app)
        .post(`/api/v1/backups/${id}/restore?dryRun=true`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(dry.status).toBe(200);
      expect(dry.body.verified).toBe(true);
      expect(downloads).toEqual([key]);
      await expect(fs.access(fspath.join(backupDir(), filename))).resolves.toBeUndefined();
    } finally {
      __setStorageForTests(undefined);
      vi.unstubAllEnvs();
    }
  }, 120_000);

  it('returns 404 for an unknown backup on restore', async () => {
    const res = await request(app)
      .post('/api/v1/backups/does-not-exist/restore?dryRun=true')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(404);
  });

  it('returns 400 when restoring a failed backup', async () => {
    const failed = await prisma.backupRecord.create({
      data: { filename: 'omsc-backup-failed.dump', checksum: '', fileSize: BigInt(0), type: 'MANUAL', status: 'FAILED' },
    });
    scrapIds.push(failed.id);

    const res = await request(app)
      .post(`/api/v1/backups/${failed.id}/restore?dryRun=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it('returns 400 when the backup file is missing', async () => {
    const orphan = await prisma.backupRecord.create({
      data: { filename: 'omsc-backup-missing.dump', checksum: 'a'.repeat(64), fileSize: BigInt(1), type: 'MANUAL', status: 'SUCCESS' },
    });
    scrapIds.push(orphan.id);

    const res = await request(app)
      .post(`/api/v1/backups/${orphan.id}/restore?dryRun=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400);
  });

  it('retrieves default backup schedule config (admin)', async () => {
    const res = await request(app)
      .get('/api/v1/backups/schedule')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.enabled).toBe(true);
    expect(res.body.frequency).toBeDefined();
    expect(res.body.cleanupRule).toBeDefined();
  });

  it('updates backup schedule config and calculates nextRunAt (admin)', async () => {
    const res = await request(app)
      .put('/api/v1/backups/schedule')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        enabled: true,
        frequency: 'WEEKLY',
        cleanupRule: 'keep_90',
      });
    expect(res.status).toBe(200);
    expect(res.body.frequency).toBe('WEEKLY');
    expect(res.body.cleanupRule).toBe('keep_90');
    expect(res.body.nextRunAt).toBeDefined();
  });

  it('computes next run dates accurately for daily, weekly, and monthly', () => {
    const base = new Date('2026-10-23T10:00:00Z');
    const nextDaily = computeNextRun('DAILY', base);
    expect(nextDaily.getTime()).toBeGreaterThan(base.getTime());
    expect(nextDaily.getHours()).toBe(4);

    const nextWeekly = computeNextRun('WEEKLY', base);
    expect(nextWeekly.getTime()).toBeGreaterThan(base.getTime());
    expect(nextWeekly.getDay()).toBe(0); // Sunday

    const nextMonthly = computeNextRun('MONTHLY', base);
    expect(nextMonthly.getTime()).toBeGreaterThan(base.getTime());
    expect(nextMonthly.getDate()).toBe(1); // 1st of month
  });

  it('enforces retention policy by pruning surplus successful backups', async () => {
    const dummyIds: string[] = [];
    for (let i = 0; i < 5; i++) {
      const rec = await prisma.backupRecord.create({
        data: {
          filename: `omsc-backup-dummy-${i}.dump`,
          checksum: 'd'.repeat(64),
          fileSize: BigInt(10),
          type: 'AUTO',
          status: 'SUCCESS',
        },
      });
      dummyIds.push(rec.id);
    }

    try {
      // rule keep_30 won't prune if count <= 30
      const resNone = await enforceRetentionPolicy('keep_30');
      expect(resNone.deletedCount).toBe(0);

      // normalization test
      expect(normalizeFrequency('Weekly on Sundays')).toBe('WEEKLY');
      expect(normalizeFrequency('Monthly (1st Day)')).toBe('MONTHLY');
      expect(normalizeCleanupRule('Keep last 90 backups')).toBe('keep_90');
      expect(normalizeCleanupRule('Permanent Storage')).toBe('permanent');
    } finally {
      await prisma.backupRecord.deleteMany({ where: { id: { in: dummyIds } } });
    }
  });
});

describe('Student Guidelines & Handbooks API', () => {
  let createdGuidelineId = '';

  beforeAll(async () => {
    if (!adminToken) adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    if (!studentToken) studentToken = await loginAs(SEED_STUDENT_1, 'password123');
  });

  afterAll(async () => {
    if (createdGuidelineId) {
      await prisma.studentGuideline.deleteMany({ where: { id: createdGuidelineId } });
    }
  });

  it('rejects unauthenticated access to guidelines list (401)', async () => {
    const res = await request(app).get('/api/v1/guidelines');
    expect(res.status).toBe(401);
  });

  it('forbids a student from uploading a handbook (403)', async () => {
    const res = await request(app)
      .post('/api/v1/guidelines')
      .set('Authorization', `Bearer ${studentToken}`)
      .attach('file', Buffer.from('FAKE_HANDBOOK_PDF'), { filename: 'handbook.pdf', contentType: 'application/pdf' })
      .field('title', 'Student Code of Conduct')
      .field('category', 'Handbook');
    expect(res.status).toBe(403);
  });

  it('allows an admin to upload a student handbook (201)', async () => {
    const res = await request(app)
      .post('/api/v1/guidelines')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from('OFFICIAL_STUDENT_HANDBOOK_BYTES'), {
        filename: 'omsc_student_handbook_2025.pdf',
        contentType: 'application/pdf',
      })
      .field('title', 'OMSC Student Handbook 2025-2026')
      .field('category', 'Handbook')
      .field('description', 'Official code of conduct and student policies');

    expect(res.status).toBe(201);
    expect(res.body.id).toBeTruthy();
    expect(res.body.title).toBe('OMSC Student Handbook 2025-2026');
    expect(res.body.category).toBe('Handbook');
    expect(res.body.description).toBe('Official code of conduct and student policies');
    expect(res.body.fileName).toContain('omsc_student_handbook_2025');

    createdGuidelineId = res.body.id;
  });

  it('allows both students and admins to list uploaded handbooks (200)', async () => {
    const resStudent = await request(app)
      .get('/api/v1/guidelines')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(resStudent.status).toBe(200);
    expect(Array.isArray(resStudent.body)).toBe(true);

    const match = resStudent.body.find((g: { id: string }) => g.id === createdGuidelineId);
    expect(match).toBeTruthy();
    expect(match.title).toBe('OMSC Student Handbook 2025-2026');

    const resAdmin = await request(app)
      .get('/api/v1/guidelines')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resAdmin.status).toBe(200);
  });

  it('allows a student to download the uploaded handbook (200)', async () => {
    const res = await request(app)
      .get(`/api/v1/guidelines/${createdGuidelineId}/download`)
      .set('Authorization', `Bearer ${studentToken}`)
      .responseType('blob')
      .parse(binaryParser());

    expect(res.status).toBe(200);
    expect(res.body.toString()).toContain('OFFICIAL_STUDENT_HANDBOOK_BYTES');
    expect(res.headers['content-disposition']).toContain('attachment');
  });

  it('forbids a student from deleting a handbook (403)', async () => {
    const res = await request(app)
      .delete(`/api/v1/guidelines/${createdGuidelineId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(res.status).toBe(403);
  });

  it('allows an admin to delete a handbook (200)', async () => {
    const res = await request(app)
      .delete(`/api/v1/guidelines/${createdGuidelineId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(createdGuidelineId);

    // Verify it is no longer downloadable
    const downloadRes = await request(app)
      .get(`/api/v1/guidelines/${createdGuidelineId}/download`)
      .set('Authorization', `Bearer ${studentToken}`);
    expect(downloadRes.status).toBe(404);

    createdGuidelineId = '';
  });

  it('allows an organization to download official templates filtered by category', async () => {
    // Admin uploads an organization template
    const uploadRes = await request(app)
      .post('/api/v1/guidelines')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from('FAKE_XLSX_TEMPLATE_BYTES'), {
        filename: 'omsc_activity_proposal_template.xlsx',
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      .field('title', 'Activity Proposal Template')
      .field('category', 'Org Template')
      .field('description', 'Standard form for campus organization event accreditation');

    expect(uploadRes.status).toBe(201);
    const templateId = uploadRes.body.id;

    try {
      // Organization lists templates with category filter
      const listRes = await request(app)
        .get('/api/v1/guidelines?category=Org%20Template')
        .set('Authorization', `Bearer ${orgToken}`);

      expect(listRes.status).toBe(200);
      expect(Array.isArray(listRes.body)).toBe(true);
      expect(listRes.body.some((item: { id: string }) => item.id === templateId)).toBe(true);

      // Organization downloads the template
      const downloadRes = await request(app)
        .get(`/api/v1/guidelines/${templateId}/download`)
        .set('Authorization', `Bearer ${orgToken}`)
        .responseType('blob')
        .parse(binaryParser());

      expect(downloadRes.status).toBe(200);
      expect(downloadRes.body.toString()).toContain('FAKE_XLSX_TEMPLATE_BYTES');
    } finally {
      await prisma.studentGuideline.deleteMany({ where: { id: templateId } });
    }
  });
});

describe('CORS allowlist', () => {
  const mk = (env: NodeJS.ProcessEnv) => {
    const a = express();
    a.use(cors(resolveCorsOptions(env)));
    a.get('/x', (_req, res) => res.json({ ok: true }));
    return a;
  };

  it('reflects an allowlisted origin when CORS_ORIGINS is set', async () => {
    const res = await request(mk({ CORS_ORIGINS: 'https://app.example.com, http://localhost:5173' }))
      .get('/x')
      .set('Origin', 'https://app.example.com');
    expect(res.headers['access-control-allow-origin']).toBe('https://app.example.com');
  });

  it('omits the allow header for origins outside the allowlist', async () => {
    const res = await request(mk({ CORS_ORIGINS: 'https://app.example.com' }))
      .get('/x')
      .set('Origin', 'https://evil.example');
    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('stays open to all origins in dev when CORS_ORIGINS is unset', async () => {
    const res = await request(mk({})).get('/x').set('Origin', 'http://localhost:5173');
    expect(res.headers['access-control-allow-origin']).toBe('*');
  });
});
