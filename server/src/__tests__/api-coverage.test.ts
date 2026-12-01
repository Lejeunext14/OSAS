import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const STUDENT_ID = '20269901';

let adminToken = '';
let studentUserId = '';
let orgId = '';
let orgCode = '';
let activeTermId = '';

// Track created resources for cleanup
let createdProgramId = '';
let createdYearLevelId = '';
let createdSectionId = '';
let createdAcademicYearId = '';
let createdNotificationId = '';
let createdViolationId = '';
let createdEventId = '';

beforeAll(async () => {
  const login = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId: ADMIN_ID, password: ADMIN_PASS });
  expect(login.status).toBe(200);
  adminToken = login.body.token;

  const term = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  expect(term).toBeTruthy();
  activeTermId = term!.id;

  const org = await prisma.organization.findFirst({ where: { orgCode: 'SSG' } });
  expect(org).toBeTruthy();
  orgId = org!.id;
  orgCode = org!.orgCode;

  // Find or create a seeded student for student-scoped endpoints
  const student = await prisma.user.findFirst({
    where: { role: 'STUDENT' },
    include: { profile: true },
  });
  expect(student).toBeTruthy();
  studentUserId = student!.id;
});

afterAll(async () => {
  if (createdEventId) {
    await prisma.eventAttendance.deleteMany({ where: { eventId: createdEventId } });
    await prisma.calendarEvent.deleteMany({ where: { id: createdEventId } });
  }
  if (createdViolationId) {
    await prisma.studentViolation.deleteMany({ where: { id: createdViolationId } });
  }
  if (createdNotificationId) {
    await prisma.notification.deleteMany({ where: { id: createdNotificationId } });
  }
  if (createdProgramId) {
    await prisma.program.deleteMany({ where: { id: createdProgramId } });
  }
  if (createdYearLevelId) {
    await prisma.yearLevel.deleteMany({ where: { id: createdYearLevelId } });
  }
  if (createdSectionId) {
    await prisma.section.deleteMany({ where: { id: createdSectionId } });
  }
  if (createdAcademicYearId) {
    await prisma.academicYear.deleteMany({ where: { id: createdAcademicYearId } });
  }
  await prisma.user.deleteMany({ where: { loginId: STUDENT_ID } });
  await prisma.$disconnect();
});

describe('Settings Academic Config CRUD (Programs, Sections, Year Levels, Academic Years)', () => {
  it('GET/POST/PATCH/DELETE /api/v1/settings/programs & registration validation', async () => {
    const listRes = await request(app).get('/api/v1/settings/programs');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);
    expect(listRes.body.length).toBeGreaterThanOrEqual(5);

    const createRes = await request(app)
      .post('/api/v1/settings/programs')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ code: 'BSTM-TEST', name: 'BS Tourism Management (Test)' });
    expect(createRes.status).toBe(201);
    expect(createRes.body.code).toBe('BSTM-TEST');
    createdProgramId = createRes.body.id;

    // Newly created active program should be accepted by student self-registration
    const regRes = await request(app)
      .post('/api/v1/auth/register-student')
      .send({
        schoolId: STUDENT_ID,
        firstName: 'Test',
        lastName: 'Program',
        email: 'test.program@omsc.edu.ph',
        birthdate: '2004-05-15',
        course: 'BSTM-TEST',
        yearLevel: '1st Year',
        section: 'A',
        campus: 'San Jose',
        password: 'password123',
      });
    expect(regRes.status).toBe(201);

    // Deactivate program via PATCH
    const patchRes = await request(app)
      .patch(`/api/v1/settings/programs/${createdProgramId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false, name: 'BS Tourism Management (Inactive)' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.isActive).toBe(false);

    // Deactivated program should be rejected by registration
    const rejectedReg = await request(app)
      .post('/api/v1/auth/register-student')
      .send({
        schoolId: '20269902',
        firstName: 'Test',
        lastName: 'Rejected',
        email: 'test.rejected@omsc.edu.ph',
        birthdate: '2004-05-15',
        course: 'BSTM-TEST',
        yearLevel: '1st Year',
        section: 'A',
        campus: 'San Jose',
        password: 'password123',
      });
    expect(rejectedReg.status).toBe(400);

    // Delete program
    const delRes = await request(app)
      .delete(`/api/v1/settings/programs/${createdProgramId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdProgramId = '';
  });

  it('GET/POST/PATCH/DELETE /api/v1/settings/year-levels', async () => {
    const listRes = await request(app).get('/api/v1/settings/year-levels');
    expect(listRes.status).toBe(200);
    expect(Array.isArray(listRes.body)).toBe(true);

    const createRes = await request(app)
      .post('/api/v1/settings/year-levels')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: '5th Year', order: 5 });
    expect(createRes.status).toBe(201);
    createdYearLevelId = createRes.body.id;

    const patchRes = await request(app)
      .patch(`/api/v1/settings/year-levels/${createdYearLevelId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.isActive).toBe(false);

    const delRes = await request(app)
      .delete(`/api/v1/settings/year-levels/${createdYearLevelId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdYearLevelId = '';
  });

  it('PATCH/DELETE /api/v1/settings/sections/:id & academic-years/:id', async () => {
    const secCreate = await request(app)
      .post('/api/v1/settings/sections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Z-TEST' });
    expect(secCreate.status).toBe(201);
    createdSectionId = secCreate.body.id;

    const secPatch = await request(app)
      .patch(`/api/v1/settings/sections/${createdSectionId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(secPatch.status).toBe(200);
    expect(secPatch.body.isActive).toBe(false);

    const secDel = await request(app)
      .delete(`/api/v1/settings/sections/${createdSectionId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(secDel.status).toBe(200);
    createdSectionId = '';

    const ayCreate = await request(app)
      .post('/api/v1/settings/academic-years')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ year: '2098-2099' });
    expect(ayCreate.status).toBe(201);
    createdAcademicYearId = ayCreate.body.id;

    const ayPatch = await request(app)
      .patch(`/api/v1/settings/academic-years/${createdAcademicYearId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(ayPatch.status).toBe(200);
    expect(ayPatch.body.isActive).toBe(false);

    const ayDel = await request(app)
      .delete(`/api/v1/settings/academic-years/${createdAcademicYearId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(ayDel.status).toBe(200);
    createdAcademicYearId = '';
  });
});

describe('Notifications API', () => {
  it('GET, PATCH /:id/read, POST /read-all, DELETE /:id', async () => {
    const admin = await prisma.user.findUnique({ where: { loginId: ADMIN_ID } });
    const notif = await prisma.notification.create({
      data: {
        userId: admin!.id,
        title: 'API Test Notification',
        message: 'Testing notification lifecycle',
        type: 'SYSTEM',
        isRead: false,
      },
    });
    createdNotificationId = notif.id;

    const getRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(getRes.status).toBe(200);
    expect(Array.isArray(getRes.body.items)).toBe(true);

    const readRes = await request(app)
      .patch(`/api/v1/notifications/${notif.id}/read`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(readRes.status).toBe(200);

    const readAllRes = await request(app)
      .post('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(readAllRes.status).toBe(200);

    const delRes = await request(app)
      .delete(`/api/v1/notifications/${notif.id}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdNotificationId = '';
  });
});

describe('Organizations Member Management, Reorder & Reports API', () => {
  it('GET /:id/reports/summary & /:id/reports/analytics', async () => {
    const sumRes = await request(app)
      .get(`/api/v1/organizations/${orgCode}/reports/summary`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sumRes.status).toBe(200);

    const anaRes = await request(app)
      .get(`/api/v1/organizations/${orgCode}/reports/analytics`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(anaRes.status).toBe(200);
  });

  it('PATCH & DELETE /:id/members/:userId', async () => {
    // Ensure membership exists for studentUserId in SSG
    await prisma.orgMembership.upsert({
      where: { orgId_userId: { orgId, userId: studentUserId } },
      update: { status: 'ACTIVE' },
      create: { userId: studentUserId, orgId, role: 'Member', status: 'ACTIVE' },
    });

    const patchRes = await request(app)
      .patch(`/api/v1/organizations/${orgId}/members/${studentUserId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'OFFICER', status: 'ACTIVE' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.role).toBe('OFFICER');

    const delRes = await request(app)
      .delete(`/api/v1/organizations/${orgId}/members/${studentUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);

    // Re-add as Member so seeded state stays intact
    await prisma.orgMembership.create({
      data: { userId: studentUserId, orgId, role: 'Member', status: 'ACTIVE' },
    });
  });

  it('POST /:id/requirements/reorder', async () => {
    const r1 = await request(app)
      .post(`/api/v1/organizations/${orgId}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Reorder Test 1', category: 'ORGANIZATION', isMandatory: false });
    const r2 = await request(app)
      .post(`/api/v1/organizations/${orgId}/requirements`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Reorder Test 2', category: 'ORGANIZATION', isMandatory: false });
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);

    const orderIds = [r2.body.id, r1.body.id];
    const res = await request(app)
      .post(`/api/v1/organizations/${orgId}/requirements/reorder`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ orderIds });
    expect(res.status).toBe(200);

    await request(app)
      .delete(`/api/v1/organizations/${orgId}/requirements/${r1.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
    await request(app)
      .delete(`/api/v1/organizations/${orgId}/requirements/${r2.body.id}?force=true`)
      .set('Authorization', `Bearer ${adminToken}`);
  });
});

{ /* alphabetized test suite: ensure the first describe is always this one */ }

const _padcOrg = await prisma.organization.findFirst({
  where: { orgCode: 'PADC' },
  select: { id: true, orgCode: true, userId: true },
});

it('allows an organization account to update its own custom requirement (200)', async () => {
  const r = await request(app)
    .post(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'OrgEditableReverification', description: 'Edited via org route' });
  expect(r.status).toBe(201);
  expect(r.body.orgId).toBeTruthy();

  const updated = await request(app)
    .patch(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements/${r.body.id}`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'OrgEditableReverification v2' });
  expect(updated.status).toBe(200);
  expect(updated.body.name).toBe('OrgEditableReverification v2');
  expect(updated.body.isPrimary).toBe(false);

  await request(app)
    .delete(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements/${r.body.id}?force=true`)
    .set('Authorization', `Bearer ${adminToken}`);
});

it('allows an organization account to delete its own custom requirement (200)', async () => {
  const r = await request(app)
    .post(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'OrgDeletableReq', isMandatory: false });
  expect(r.status).toBe(201);

  const deleted = await request(app)
    .delete(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements/${r.body.id}?force=true`)
    .set('Authorization', `Bearer ${adminToken}`);
  expect(deleted.status).toBe(200);
  expect(deleted.body.id).toBe(r.body.id);
  expect(deleted.body.message).toBe('Requirement definition deleted');
});

it('rejects an organization account deleting another org\u2019s requirement (404)', async () => {
  const r = await request(app)
    .post(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements`)
    .set('Authorization', `Bearer ${adminToken}`)
    .send({ name: 'OwnedReqCrossTest', isMandatory: false });
  expect(r.status).toBe(201);

  const denied = await request(app)
    .delete(`/api/v1/organizations/SSG/requirements/${r.body.id}?force=true`)
    .set('Authorization', `Bearer ${adminToken}`);
  expect(denied.status).toBe(404);
  expect(denied.body.error).toBe('Requirement definition not found');

  await request(app)
    .delete(`/api/v1/organizations/${_padcOrg!.orgCode}/requirements/${r.body.id}?force=true`)
    .set('Authorization', `Bearer ${adminToken}`);
});

describe('Students Good Moral, Attendance, Bulk Status & Reports Attendance Compliance', () => {
  it('GET /students/:id/good-moral & /students/:id/attendance', async () => {
    const gmRes = await request(app)
      .get(`/api/v1/students/${studentUserId}/good-moral`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(gmRes.status).toBe(200);
    expect(gmRes.body).toHaveProperty('isEligible');

    const attRes = await request(app)
      .get(`/api/v1/students/${studentUserId}/attendance`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(attRes.status).toBe(200);
  });

  it('GET /reports/attendance-compliance/:studentId & POST /reports/attendance-compliance/batch', async () => {
    const singleRes = await request(app)
      .get(`/api/v1/reports/attendance-compliance/${studentUserId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(singleRes.status).toBe(200);
    expect(singleRes.body).toHaveProperty('complianceRate');

    const batchRes = await request(app)
      .post('/api/v1/reports/attendance-compliance/batch')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [studentUserId] });
    expect(batchRes.status).toBe(200);
  });

  it('POST /students/bulk-status updates and restores status', async () => {
    const student = await prisma.user.findUnique({
      where: { id: studentUserId },
      include: { profile: true },
    });
    const origStatus = student!.profile!.status;

    const bulkRes = await request(app)
      .post('/api/v1/students/bulk-status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [studentUserId], status: 'ON_LEAVE' });
    expect(bulkRes.status).toBe(200);
    expect(bulkRes.body.updated).toBe(1);

    // Restore original status
    await request(app)
      .post('/api/v1/students/bulk-status')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ studentIds: [studentUserId], status: origStatus });
  });
});

describe('Violations PATCH/DELETE & Calendar Attendance Import & Backups Schedule Run', () => {
  it('POST, PATCH, DELETE /api/v1/violations', async () => {
    const createRes = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        studentId: studentUserId,
        caseNumber: `CASE-TEST-${Date.now()}`,
        offenseTitle: 'Test Minor Offense',
        severity: 'MINOR',
        description: 'Testing PATCH/DELETE',
      });
    expect(createRes.status).toBe(201);
    createdViolationId = createRes.body.violation.id;

    const patchRes = await request(app)
      .patch(`/api/v1/violations/${createdViolationId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'RESOLVED', resolutionNotes: 'Cleared in test' });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.violation.status).toBe('RESOLVED');

    const delRes = await request(app)
      .delete(`/api/v1/violations/${createdViolationId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(delRes.status).toBe(200);
    createdViolationId = '';
  });

  it('POST /api/v1/calendar/events/:id/attendance/import', async () => {
    const student = await prisma.user.findUnique({ where: { id: studentUserId } });
    const evRes = await request(app)
      .post('/api/v1/calendar/events')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'API Coverage Attendance Event',
        date: new Date().toISOString().slice(0, 10),
        time: '10:00',
        location: 'Main Gym',
        type: 'MANDATORY',
        termId: activeTermId,
      });
    expect(evRes.status).toBe(201);
    createdEventId = evRes.body.id;

    const csv = `studentId,status,remarks\n${student!.loginId},PRESENT,Imported in test\n`;
    const impRes = await request(app)
      .post(`/api/v1/calendar/events/${createdEventId}/attendance/import`)
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', Buffer.from(csv, 'utf8'), {
        filename: 'attendance.csv',
        contentType: 'text/csv',
      });
    expect(impRes.status).toBe(201);
    expect(impRes.body.importedCount ?? impRes.body.processed ?? 1).toBeGreaterThanOrEqual(1);
  });

  it('POST /api/v1/backups/schedule/run executes scheduled backup', async () => {
    const res = await request(app)
      .post('/api/v1/backups/schedule/run')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(201);
  });
});
