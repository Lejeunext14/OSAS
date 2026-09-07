import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { app } from '../app';
import { prisma } from '../lib/prisma';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const SEED_STUDENT_ID = '903111222'; // seeded by prisma/seed.ts
const SEED_STUDENT_PASS = 'password123';

const IMPORTED_IDS = ['912345001', '912345002'];
const IMPORT_LOG_FILE = 'integration_test_import.csv';

const validCsv = [
  'StudentID,FirstName,LastName,Course,YearLevel,Section,Campus',
  '912345001,Zara,E2E,BSIT,2nd Year,A,San Jose',
  '912345002,Yann,LeCun,BEEd,1st Year,B,Sablayan',
].join('\n');

const edgeCsv = [
  'StudentID,FirstName,LastName,Course,YearLevel,Section,Campus',
  '912345001,Zara,E2E,BSIT,2nd Year,A,San Jose',
  '912345001,Zara,E2EDup,BSIT,2nd Year,A,San Jose',
  '912399990,John,Doe,NOTACOURSE,1st Year,A,San Jose',
  ',NoID,Student,BSIT,1st Year,A,San Jose',
].join('\n');

let adminToken = '';
let studentToken = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

afterAll(async () => {
  await prisma.user.deleteMany({ where: { loginId: { in: IMPORTED_IDS } } });
  await prisma.auditLog.deleteMany({
    where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: IMPORT_LOG_FILE } },
  });
  await prisma.$disconnect();
});

describe('Data Integration API', () => {
  beforeAll(async () => {
    adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    studentToken = await loginAs(SEED_STUDENT_ID, SEED_STUDENT_PASS);
  });

  describe('auth guards', () => {
    it('rejects requests without a token', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .attach('file', Buffer.from(validCsv), { filename: 'a.csv', contentType: 'text/csv' });
      expect(res.status).toBe(401);
    });

    it('rejects non-admin roles', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${studentToken}`)
        .attach('file', Buffer.from(validCsv), { filename: 'a.csv', contentType: 'text/csv' });
      expect(res.status).toBe(403);
    });
  });

  describe('POST /preview', () => {
    it('parses a CSV and suggests a column mapping', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(validCsv), { filename: 'students.csv', contentType: 'text/csv' });

      expect(res.status).toBe(200);
      expect(res.body.fileName).toBe('students.csv');
      expect(res.body.headers).toEqual(['StudentID', 'FirstName', 'LastName', 'Course', 'YearLevel', 'Section', 'Campus']);
      expect(res.body.suggestedMapping.StudentID).toBe('schoolId');
      expect(res.body.suggestedMapping.Course).toBe('course');
      expect(res.body.totalRows).toBe(2);
      expect(res.body.sampleRows).toHaveLength(2);
      expect(res.body.sampleRows[0].StudentID).toBe('912345001');
    });

    it('returns 400 when the file has no data rows', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/preview')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from('ID,Name\n'), { filename: 'empty.csv', contentType: 'text/csv' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/no data rows/i);
    });
  });

  describe('POST /validate', () => {
    it('marks every row valid for a clean CSV', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(validCsv), { filename: 'students.csv', contentType: 'text/csv' });

      expect(res.status).toBe(200);
      expect(res.body.totalRecords).toBe(2);
      expect(res.body.validCount).toBe(2);
      expect(res.body.errorCount).toBe(0);
      expect(res.body.records.every((r: { isValid: boolean }) => r.isValid)).toBe(true);
    });

    it('flags in-file duplicates, unknown courses, and missing IDs per row', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(edgeCsv), { filename: 'edges.csv', contentType: 'text/csv' });

      expect(res.status).toBe(200);
      expect(res.body.totalRecords).toBe(4);
      expect(res.body.validCount).toBe(1);
      expect(res.body.duplicateCount).toBe(1);

      const dup = res.body.records.find((r: { schoolId: string; lastName: string }) => r.schoolId === '912345001' && r.lastName === 'E2EDup');
      expect(dup.isDuplicateInFile).toBe(true);
      expect(dup.errors).toContain('Duplicate ID found within the uploaded file');

      const badCourse = res.body.records.find((r: { schoolId: string }) => r.schoolId === '912399990');
      expect(badCourse.errors).toContain('Unrecognized academic program: NOTACOURSE');

      const missingId = res.body.records.find((r: { schoolId: string }) => r.schoolId === '');
      expect(missingId.errors).toContain('Missing School ID Number');
    });

    it('parses a real .xlsx workbook', async () => {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Students');
      ws.addRow(['SchoolID', 'First Name', 'Last Name', 'Course', 'Year Level', 'Section', 'Campus']);
      ws.addRow(['912399991', 'Grace', 'Hopper', 'BSIT', '4th Year', 'C', 'San Jose']);
      const buffer = await wb.xlsx.writeBuffer();

      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', buffer as unknown as Buffer, { filename: 'students.xlsx', contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      expect(res.status).toBe(200);
      expect(res.body.totalRecords).toBe(1);
      expect(res.body.validCount).toBe(1);
      expect(res.body.records[0].firstName).toBe('Grace');
    });

    it('applies a custom column mapping sent over multipart', async () => {
      const csv = 'C1,C2,C3,C4,C5,C6,C7\n912399992,X,Student,BSIT,1st Year,A,San Jose\n';
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(csv), { filename: 'generic.csv', contentType: 'text/csv' })
        .field(
          'mapping',
          JSON.stringify({ C1: 'schoolId', C2: 'firstName', C3: 'lastName', C4: 'course', C5: 'yearLevel', C6: 'section', C7: 'campus' })
        );

      expect(res.status).toBe(200);
      expect(res.body.records[0]).toMatchObject({
        schoolId: '912399992',
        firstName: 'X',
        course: 'BSIT',
        isValid: true,
      });
    });

    it('rejects non-spreadsheet extensions with a JSON 400', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from('PK'), { filename: 'bad.pdf', contentType: 'application/pdf' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/unsupported file type/i);
    });

    it('rejects legacy .xls with a clear message', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from('legacy biff bytes'), { filename: 'old.xls', contentType: 'application/vnd.ms-excel' });
      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/\.xls files are not supported/);
    });
  });

  describe('POST /execute-import + /history', () => {
    const bsitAdminCodes = 10;

    it('imports students atomically with users, profiles, and requirement rows', async () => {
      const records = [
        { schoolId: '912345001', firstName: 'Zara', lastName: 'E2E', course: 'BSIT', yearLevel: '2nd Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        { schoolId: '912345002', firstName: 'Yann', lastName: 'LeCun', course: 'BEEd', yearLevel: '1st Year', section: 'B', department: 'General Academic', campus: 'Sablayan' },
      ];

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ validRecords: records, fileName: IMPORT_LOG_FILE });

      expect(res.status).toBe(200);
      expect(res.body.importedCount).toBe(2);

      const bsit = await prisma.user.findUnique({
        where: { loginId: '912345001' },
        include: { profile: true },
      });
      expect(bsit?.profile?.course).toBe('BSIT');

      const beed = await prisma.user.findUnique({
        where: { loginId: '912345002' },
        include: { profile: true },
      });
      expect(beed?.profile?.schoolId).toBe('912345002');

      // student_requirements.studentId holds the User UUID, not the loginId.
      // BSIT: 10 admin + req_padc + req_it_club = 12; BEEd: + req_ymo + req_edu_club = 12
      for (const user of [bsit, beed]) {
        const count = await prisma.studentRequirement.count({ where: { studentId: user!.id } });
        expect(count).toBe(bsitAdminCodes + 2);
      }
      const bsitCodes = await requirementCodesFor(bsit!.id);
      expect(bsitCodes).toContain('req_padc');
      expect(bsitCodes).toContain('req_it_club');
      const beedCodes = await requirementCodesFor(beed!.id);
      expect(beedCodes).toContain('req_ymo');
      expect(beedCodes).toContain('req_edu_club');

      // Audit log / history
      const log = await prisma.auditLog.findFirst({
        where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: IMPORT_LOG_FILE } },
      });
      expect(log).toBeTruthy();
      expect((log?.payloadDelta as { importedCount?: number }).importedCount).toBe(2);
    });

    it('surfaces the import in GET /history', async () => {
      const res = await request(app)
        .get('/api/v1/data-integration/history')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      const hit = (res.body as Array<{ fileName: string; importedCount: number }>).find((h) => h.fileName === IMPORT_LOG_FILE);
      expect(hit).toBeTruthy();
      expect(hit!.importedCount).toBe(2);
    });

    it('rejects rows that fail server-side re-validation with 400 and writes nothing', async () => {
      const records = [
        // 912345001 already imported by the first test -> caught at re-validation
        { schoolId: '912345001', firstName: 'Dup', lastName: 'Collision', course: 'BSIT', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        // unrecognized program
        { schoolId: '912345005', firstName: 'New', lastName: 'NoCourse', course: 'NOTACOURSE', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        // missing names
        { schoolId: '912345006', firstName: '', lastName: '', course: 'BSIT', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        // in-payload duplicate of the row above
        { schoolId: '912345006', firstName: 'Again', lastName: 'Dup', course: 'BSIT', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        // malformed row (null) -> missing-field errors instead of a 500
        null,
      ];

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ validRecords: records, fileName: 'revalidation_reject.csv' });

      expect(res.status).toBe(400);
      expect(res.body.invalidCount).toBe(5);
      const schoolIds = (res.body.invalidRecords as Array<{ schoolId: string; errors: string[] }>).map((r) => r.schoolId);
      expect(schoolIds).toContain('912345001');
      expect(schoolIds).toContain('912345005');
      expect(schoolIds).toContain('912345006');

      // Nothing was written
      const created = await prisma.user.count({ where: { loginId: { in: ['912345005', '912345006'] } } });
      expect(created).toBe(0);
      const noAudit = await prisma.auditLog.findFirst({
        where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: 'revalidation_reject.csv' } },
      });
      expect(noAudit).toBeNull();
    });

    it('rolls back the whole batch when the DB rejects a write mid-transaction', async () => {
      // Legacy/inconsistent data: a user whose profile.schoolId differs from its
      // loginId. Server-side re-validation only looks up users.loginId, so the
      // collision is undetectable until the profile insert hits the unique
      // constraint inside the transaction - proving atomic rollback.
      const collidingSchoolId = '912399900';
      const legacy = await prisma.user.create({
        data: { loginId: '913700001', passwordHash: 'x', role: 'STUDENT' },
      });
      await prisma.profile.create({
        data: { userId: legacy.id, schoolId: collidingSchoolId, firstName: 'Legacy', lastName: 'Row' },
      });

      try {
        const res = await request(app)
          .post('/api/v1/data-integration/execute-import')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            validRecords: [{ schoolId: collidingSchoolId, firstName: 'New', lastName: 'Collider', course: 'BSIT', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' }],
            fileName: 'mid_tx_rollback.csv',
          });

        expect(res.status).toBe(500);

        const partial = await prisma.user.findUnique({ where: { loginId: collidingSchoolId } });
        expect(partial).toBeNull();
        const noAudit = await prisma.auditLog.findFirst({
          where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: 'mid_tx_rollback.csv' } },
        });
        expect(noAudit).toBeNull();
      } finally {
        await prisma.user.delete({ where: { id: legacy.id } });
      }
    });
  });
});

async function requirementCodesFor(studentId: string): Promise<string[]> {
  const reqs = await prisma.studentRequirement.findMany({
    where: { studentId },
    select: { requirementId: true },
  });
  if (reqs.length === 0) return [];
  const defs = await prisma.requirementDefinition.findMany({
    where: { id: { in: reqs.map((r) => r.requirementId) } },
    select: { code: true },
  });
  return defs.map((d) => d.code);
}