import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Response as SuperagentResponse } from 'superagent';
import ExcelJS from 'exceljs';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

/**
 * Critical API journey: an admin creates a semester, downloads the student
 * import template, fills it, validates and imports it, then validates the
 * student's ID. The same journey checks that organizations can download the
 * template but cannot import, and that students cannot download it at all.
 *
 * This is intentionally one ordered test so a failure shows which step of the
 * real workflow broke.
 */

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const ORG_ID = 'ORG-SSG';
const ORG_PASS = 'ssg123';
const SEEDED_STUDENT_ID = '903111222';
const SEEDED_STUDENT_PASS = 'password123';

const JOURNEY_STUDENT_ID = '914000001';
const JOURNEY_FILE = 'journey_template_import.xlsx';
const JOURNEY_YEAR = '2096-2097';
const JOURNEY_TERM = 'SECOND_SEMESTER';

let adminToken = '';
let orgToken = '';
let seededStudentToken = '';
let journeyTermId = '';
let journeyUserId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

function parseBinary(
  res: SuperagentResponse,
  callback: (err: Error | null, body: Buffer) => void
): void {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
  res.on('error', (error: Error) => callback(error, Buffer.alloc(0)));
}

async function cleanupJourneyData(): Promise<void> {
  const user = await prisma.user.findUnique({ where: { loginId: JOURNEY_STUDENT_ID } });
  if (user) {
    await prisma.studentRequirement.deleteMany({ where: { studentId: user.id } });
    await prisma.orgMembership.deleteMany({ where: { userId: user.id } });
    await prisma.enrollmentRecord.deleteMany({ where: { studentId: user.id } });
    await prisma.user.delete({ where: { id: user.id } });
  }

  const term = await prisma.academicTerm.findUnique({
    where: { academicYear_term: { academicYear: JOURNEY_YEAR, term: JOURNEY_TERM } },
  });
  if (term) {
    await prisma.enrollmentRecord.deleteMany({ where: { termId: term.id } });
    await prisma.academicTerm.delete({ where: { id: term.id } });
  }

  const batches = await prisma.importBatch.findMany({
    where: { fileName: JOURNEY_FILE },
    select: { id: true },
  });
  if (batches.length > 0) {
    const batchIds = batches.map((batch) => batch.id);
    await prisma.archiveDocument.deleteMany({ where: { batchId: { in: batchIds } } });
    await prisma.importBatch.deleteMany({ where: { id: { in: batchIds } } });
  }

  await prisma.auditLog.deleteMany({
    where: { payloadDelta: { path: ['fileName'], equals: JOURNEY_FILE } },
  });
}

beforeAll(async () => {
  adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
  orgToken = await loginAs(ORG_ID, ORG_PASS);
  seededStudentToken = await loginAs(SEEDED_STUDENT_ID, SEEDED_STUDENT_PASS);
  await cleanupJourneyData();
});

afterAll(async () => {
  await cleanupJourneyData();
  await prisma.$disconnect();
});

describe('Critical journey — template import to verified semester enrollment', () => {
  it(
    'admin creates a term, imports a template, validates the student ID, and roles stay scoped',
    async () => {
      // 1. Admin creates the target semester (the Settings "Add Semester" step).
      const termRes = await request(app)
        .post('/api/v1/terms')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ academicYear: JOURNEY_YEAR, term: JOURNEY_TERM });
      expect(termRes.status).toBe(201);
      journeyTermId = termRes.body.id;
      expect(termRes.body.isActive).toBe(false);

      // 2. Admin downloads the generic template and fills one row.
      const templateRes = await request(app)
        .get('/api/v1/data-integration/template')
        .set('Authorization', `Bearer ${adminToken}`)
        .buffer(true)
        .parse(parseBinary);
      expect(templateRes.status).toBe(200);

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(
        templateRes.body as unknown as Parameters<typeof workbook.xlsx.load>[0]
      );

      const [program, yearLevel, section] = await Promise.all([
        prisma.program.findFirst({ where: { isActive: true }, orderBy: { code: 'asc' } }),
        prisma.yearLevel.findFirst({ where: { isActive: true }, orderBy: { order: 'asc' } }),
        prisma.section.findFirst({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      ]);
      expect(program).not.toBeNull();

      workbook.getWorksheet('Students')!.addRow([
        JOURNEY_STUDENT_ID,
        'Journey',
        'Importer',
        program!.code,
        yearLevel?.name ?? '1st Year',
        section?.name ?? 'A',
        'General Academic',
        'San Jose',
      ]);
      const workbookBuffer = await workbook.xlsx.writeBuffer();

      // 3. Validate the filled template through the real upload endpoint.
      const validationRes = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', workbookBuffer as unknown as Buffer, {
          filename: JOURNEY_FILE,
          contentType:
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
      expect(validationRes.status).toBe(200);
      expect(validationRes.body.totalRecords).toBe(1);
      expect(validationRes.body.validCount).toBe(1);
      expect(validationRes.body.errorCount).toBe(0);
      expect(validationRes.body.records[0].schoolId).toBe(JOURNEY_STUDENT_ID);

      // 4. Import into the newly created semester.
      const records = validationRes.body.records
        .filter((record: { isValid: boolean }) => record.isValid)
        .map((record: Record<string, unknown>) => ({
          schoolId: record.schoolId,
          firstName: record.firstName,
          lastName: record.lastName,
          course: record.course,
          yearLevel: record.yearLevel,
          section: record.section,
          department: record.department,
          campus: record.campus,
        }));

      const importRes = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ validRecords: records, fileName: JOURNEY_FILE, termId: journeyTermId });
      expect(importRes.status).toBe(200);
      expect(importRes.body.importedCount).toBe(1);

      const journeyUser = await prisma.user.findUnique({
        where: { loginId: JOURNEY_STUDENT_ID },
        include: { profile: true },
      });
      expect(journeyUser).not.toBeNull();
      journeyUserId = journeyUser!.id;

      const pendingEnrollment = await prisma.enrollmentRecord.findUnique({
        where: {
          studentId_termId: { studentId: journeyUserId, termId: journeyTermId },
        },
      });
      expect(pendingEnrollment).not.toBeNull();
      expect(pendingEnrollment?.approvalStatus).toBe('PENDING_ID_VALIDATION');
      expect(pendingEnrollment?.isEnrolled).toBe(false);

      // 5. Admin validates the physical ID, which approves the term enrollment
      // and generates the clearance requirements.
      const validateIdRes = await request(app)
        .post(`/api/v1/terms/${journeyTermId}/enrollments/${journeyUserId}/validate-id`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(validateIdRes.status).toBe(200);
      expect(validateIdRes.body.approvalStatus).toBe('APPROVED');

      const approvedEnrollment = await prisma.enrollmentRecord.findUnique({
        where: {
          studentId_termId: { studentId: journeyUserId, termId: journeyTermId },
        },
      });
      expect(approvedEnrollment?.isEnrolled).toBe(true);
      expect(approvedEnrollment?.approvalStatus).toBe('APPROVED');

      const requirementCount = await prisma.studentRequirement.count({
        where: { studentId: journeyUserId, termId: journeyTermId },
      });
      expect(requirementCount).toBeGreaterThan(0);

      // 6. Imported records are intentionally not self-service accounts yet:
      // the student must claim the record after SAS verifies the physical ID.
      const studentLogin = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: JOURNEY_STUDENT_ID, password: 'password123' });
      expect(studentLogin.status).toBe(403);
      expect(studentLogin.body.requiresAccountClaim).toBe(true);

      // 7. The import is visible in admin history.
      const historyRes = await request(app)
        .get('/api/v1/data-integration/history')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(historyRes.status).toBe(200);
      const historyEntry = historyRes.body.find(
        (entry: { fileName: string }) => entry.fileName === JOURNEY_FILE
      );
      expect(historyEntry).toBeTruthy();
      expect(historyEntry.importedCount).toBe(1);

      // 8. Role boundaries: org can download but not import; student cannot download.
      const orgTemplateRes = await request(app)
        .get('/api/v1/data-integration/template')
        .set('Authorization', `Bearer ${orgToken}`)
        .buffer(true)
        .parse(parseBinary);
      expect(orgTemplateRes.status).toBe(200);

      const orgImportRes = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${orgToken}`)
        .send({ validRecords: records, fileName: JOURNEY_FILE, termId: journeyTermId });
      expect(orgImportRes.status).toBe(403);

      const studentTemplateRes = await request(app)
        .get('/api/v1/data-integration/template')
        .set('Authorization', `Bearer ${seededStudentToken}`)
        .buffer(true)
        .parse(parseBinary);
      expect(studentTemplateRes.status).toBe(403);

      const anonymousTemplateRes = await request(app)
        .get('/api/v1/data-integration/template')
        .buffer(true)
        .parse(parseBinary);
      expect(anonymousTemplateRes.status).toBe(401);
    },
    240_000
  );
});
