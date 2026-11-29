import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import type { Response as SuperagentResponse } from 'superagent';
import ExcelJS from 'exceljs';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const SEED_STUDENT_ID = '903111222'; // seeded by prisma/seed.ts
const SEED_STUDENT_PASS = 'password123';
const ORG_ID = 'ORG-SSG';
const ORG_PASS = 'ssg123';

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
let organizationToken = '';
let activeTermId = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ loginId, password });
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

afterAll(async () => {
  await prisma.archiveDocument.deleteMany({ where: { category: 'Data Import' } });
  await prisma.user.deleteMany({ where: { loginId: { in: IMPORTED_IDS } } });
  await prisma.auditLog.deleteMany({
    where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: IMPORT_LOG_FILE } },
  });
  await prisma.importBatch.deleteMany({
    where: { fileName: { in: [IMPORT_LOG_FILE, 'layer_update.csv'] } },
  });
  await prisma.$disconnect();
});

describe('Data Integration API', () => {
  beforeAll(async () => {
    adminToken = await loginAs(ADMIN_ID, ADMIN_PASS);
    studentToken = await loginAs(SEED_STUDENT_ID, SEED_STUDENT_PASS);
    organizationToken = await loginAs(ORG_ID, ORG_PASS);
    const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    activeTermId = activeTerm!.id;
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

  describe('GET /template', () => {
    const downloadTemplate = async (token?: string) => {
      const req = request(app).get('/api/v1/data-integration/template');
      if (token) req.set('Authorization', `Bearer ${token}`);
      return req.buffer(true).parse(parseBinary);
    };

    it('downloads the generic workbook for an admin', async () => {
      const res = await downloadTemplate(adminToken);
      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toContain(
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      expect(res.headers['content-disposition']).toContain('student-import-template.xlsx');

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(
        res.body as unknown as Parameters<typeof workbook.xlsx.load>[0]
      );
      expect(workbook.worksheets[0].name).toBe('Students');
      expect(workbook.getWorksheet('Instructions')).toBeDefined();
      expect(workbook.getWorksheet('Lists')?.state).toBe('hidden');

      const students = workbook.getWorksheet('Students')!;
      expect(students.getRow(1).values).toEqual([
        undefined,
        'Student ID',
        'First Name',
        'Last Name',
        'Course',
        'Year Level',
        'Section',
        'Department',
        'Campus',
      ]);

      const validations = (
        students as unknown as {
          dataValidations: { model: Record<string, { formulae: unknown[] }> };
        }
      ).dataValidations.model;
      // ExcelJS expands a range validation into one entry per cell on write.
      expect(validations.D2.formulae[0]).toContain("'Lists'!$A$2");
      expect(validations.E2.formulae[0]).toContain("'Lists'!$B$2");
      expect(validations.F2.formulae[0]).toContain("'Lists'!$C$2");
      expect(validations.D1000).toBeDefined();
      expect(validations.E1000).toBeDefined();
      expect(validations.F1000).toBeDefined();
    });

    it('allows organization downloads', async () => {
      const res = await downloadTemplate(organizationToken);
      expect(res.status).toBe(200);
    });

    it('rejects students and unauthenticated requests', async () => {
      const studentRes = await downloadTemplate(studentToken);
      expect(studentRes.status).toBe(403);

      const anonymousRes = await downloadTemplate();
      expect(anonymousRes.status).toBe(401);
    });

    it('produces a workbook the importer accepts', async () => {
      const res = await downloadTemplate(adminToken);
      expect(res.status).toBe(200);

      const [program, level, section] = await Promise.all([
        prisma.program.findFirst({ where: { isActive: true }, orderBy: { code: 'asc' } }),
        prisma.yearLevel.findFirst({ where: { isActive: true }, orderBy: { order: 'asc' } }),
        prisma.section.findFirst({ where: { isActive: true }, orderBy: { name: 'asc' } }),
      ]);
      expect(program).not.toBeNull();

      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(
        res.body as unknown as Parameters<typeof workbook.xlsx.load>[0]
      );
      workbook.getWorksheet('Students')!.addRow([
        '912399993',
        'Template',
        'Roundtrip',
        program!.code,
        level?.name ?? '1st Year',
        section?.name ?? 'A',
        'General Academic',
        'San Jose',
      ]);
      const buffer = await workbook.xlsx.writeBuffer();

      const validation = await request(app)
        .post('/api/v1/data-integration/validate')
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', buffer as unknown as Buffer, {
          filename: 'template-roundtrip.xlsx',
          contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });

      expect(validation.status).toBe(200);
      expect(validation.body.validCount).toBe(1);
      expect(validation.body.errorCount).toBe(0);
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
      expect(missingId.errors).toContain('Missing Student Number');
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

    it('requires an explicit academic term', async () => {
      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [{
            schoolId: '912345099',
            firstName: 'No',
            lastName: 'Term',
            course: 'BSIT',
            yearLevel: '1st Year',
            section: 'A',
            department: 'General Academic',
            campus: 'San Jose',
          }],
          fileName: 'missing_term.csv',
        });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/academic term/i);
    });

    it('imports students atomically with users, profiles, and requirement rows', async () => {
      const records = [
        { schoolId: '912345001', firstName: 'Zara', lastName: 'E2E', course: 'BSIT', yearLevel: '2nd Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
        { schoolId: '912345002', firstName: 'Yann', lastName: 'LeCun', course: 'BEEd', yearLevel: '1st Year', section: 'B', department: 'General Academic', campus: 'Sablayan' },
      ];

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ validRecords: records, fileName: IMPORT_LOG_FILE, termId: activeTermId });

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
      // An import creates a pending semester record, so no requirements yet.
      for (const user of [bsit, beed]) {
        const count = await prisma.studentRequirement.count({ where: { studentId: user!.id } });
        expect(count).toBe(0);
      }

      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      expect(activeTerm).toBeTruthy();
      for (const user of [bsit, beed]) {
        const enrollment = await prisma.enrollmentRecord.findUnique({
          where: { studentId_termId: { studentId: user!.id, termId: activeTerm!.id } },
        });
        expect(enrollment?.course).toBe(user!.profile?.course);
        expect(enrollment?.yearLevel).toBe(user!.profile?.yearLevel);
        expect(enrollment?.isEnrolled).toBe(false);
        expect(enrollment?.approvalStatus).toBe('PENDING_ID_VALIDATION');
      }

      // SAS validates each physical ID; only then are requirements created.
      for (const user of [bsit, beed]) {
        const validated = await request(app)
          .post(`/api/v1/terms/${activeTermId}/enrollments/${user!.id}/validate-id`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(validated.status).toBe(200);
        expect(validated.body.approvalStatus).toBe('APPROVED');
      }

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

      // Successful imports auto-publish into the Organization Archive
      const batch = await prisma.importBatch.findFirst({
        where: { fileName: IMPORT_LOG_FILE },
        include: { document: true },
      });
      expect(batch?.document).toBeTruthy();
      expect(batch?.document?.category).toBe('Data Import');
      expect(batch?.document?.status).toBe('PENDING');
      expect(batch?.document?.mimeType).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    });

    it('creates new students and layers existing students on re-import', async () => {
      // Existing student (912345001, created by the import test above) with a
      // MATCHING name -> profile is layered/updated in place (no duplicate).
      // A brand-new student alongside -> created.
      const records = [
        { schoolId: '912345001', firstName: 'Zara', lastName: 'E2E', course: 'BSIT', yearLevel: '3rd Year', section: 'C', department: 'General Academic', campus: 'Mamburao' },
        { schoolId: '912399991', firstName: 'Ada', lastName: 'Lovelace', course: 'BSIT', yearLevel: '1st Year', section: 'A', department: 'General Academic', campus: 'San Jose' },
      ];

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ validRecords: records, fileName: 'layer_update.csv', termId: activeTermId });

      expect(res.status).toBe(200);
      expect(res.body.importedCount).toBe(1);
      expect(res.body.updatedCount).toBe(1);

      const users = await prisma.user.findMany({ where: { loginId: '912345001' }, include: { profile: true } });
      expect(users).toHaveLength(1);
      expect(users[0].profile?.yearLevel).toBe('3rd Year');
      expect(users[0].profile?.section).toBe('C');
      expect(users[0].profile?.campus).toBe('Mamburao');
      expect(users[0].profile?.firstName).toBe('Zara');

      const history = users[0].profile?.academicHistory as Array<{ yearLevel?: string }> | null;
      expect(Array.isArray(history)).toBe(true);
      expect(history!.some((h) => h.yearLevel === '3rd Year')).toBe(true);

      const created = await prisma.user.count({ where: { loginId: '912399991' } });
      expect(created).toBe(1);

      const activeTerm = await prisma.academicTerm.findFirst({ where: { isActive: true } });
      const updatedEnrollment = await prisma.enrollmentRecord.findUnique({
        where: { studentId_termId: { studentId: users[0].id, termId: activeTerm!.id } },
      });
      expect(updatedEnrollment?.yearLevel).toBe('3rd Year');
      expect(updatedEnrollment?.section).toBe('C');

      // Cleanup
      await prisma.user.deleteMany({ where: { loginId: { in: ['912399991'] } } });
      await prisma.studentRequirement.deleteMany({
        where: { student: { loginId: '912399991' } },
      });
      await prisma.auditLog.deleteMany({
        where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: 'layer_update.csv' } },
      });
    });

    it('replaces stale course memberships when an import changes a student course', async () => {
      const schoolId = '912399880';
      const user = await prisma.user.create({
        data: { loginId: schoolId, passwordHash: 'x', role: 'STUDENT' },
      });
      await prisma.profile.create({
        data: {
          userId: user.id,
          schoolId,
          firstName: 'Course',
          lastName: 'Shifter',
          course: 'BSIT',
        },
      });
      const oldOrgs = await prisma.organization.findMany({
        where: { orgCode: { in: ['SSG', 'PADC'] } },
      });
      await prisma.orgMembership.createMany({
        data: oldOrgs.map((org) => ({
          orgId: org.id,
          userId: user.id,
          role: 'MEMBER',
          status: 'ACTIVE',
        })),
      });

      try {
        const res = await request(app)
          .post('/api/v1/data-integration/execute-import')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            validRecords: [{
              schoolId,
              firstName: 'Course',
              lastName: 'Shifter',
              course: 'BEEd',
              yearLevel: '2nd Year',
              section: 'A',
              department: 'General Academic',
              campus: 'San Jose',
            }],
            fileName: 'course_shift.csv',
            termId: activeTermId,
          });

        expect(res.status).toBe(200);
        expect(res.body.updatedCount).toBe(1);

        // The new term starts pending; validate the ID to trigger the new
        // course's default memberships.
        const validated = await request(app)
          .post(`/api/v1/terms/${activeTermId}/enrollments/${user.id}/validate-id`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(validated.status).toBe(200);

        const memberships = await prisma.orgMembership.findMany({
          where: { userId: user.id },
          include: { organization: true },
        });
        expect(
          memberships.map((m) => m.organization.orgCode.toUpperCase()).sort()
        ).toEqual(['BEED', 'SSG']);
      } finally {
        await prisma.user.delete({ where: { id: user.id } });
      }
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

    it('snapshots the exact file contents into import_batches (Type A ledger)', async () => {
      const batch = await prisma.importBatch.findFirst({
        where: { fileName: IMPORT_LOG_FILE },
        orderBy: { importedAt: 'desc' },
      });
      expect(batch).toBeTruthy();
      expect(batch!.createdCount).toBe(2);
      expect(batch!.updatedCount).toBe(0);

      const rows = batch!.rows as Array<{
        rowNumber: number;
        schoolId: string;
        firstName: string;
        course: string;
        action: string;
      }>;
      expect(rows).toHaveLength(2);
      expect(rows.map((r) => r.schoolId).sort()).toEqual(['912345001', '912345002']);
      expect(rows[0].rowNumber).toBe(2); // 1-indexed counting the header row
      expect(rows.every((r) => r.action === 'CREATED')).toBe(true);

      // Re-imported batch records per-row UPDATED actions from layer_update.csv
      const updateBatch = await prisma.importBatch.findFirst({
        where: { fileName: 'layer_update.csv' },
        orderBy: { importedAt: 'desc' },
      });
      expect(updateBatch).toBeTruthy();
      const updateRows = updateBatch!.rows as Array<{ schoolId: string; action: string; yearLevel: string }>;
      expect(updateRows.find((r) => r.schoolId === '912345001')?.action).toBe('UPDATED');
      expect(updateRows.find((r) => r.schoolId === '912345001')?.yearLevel).toBe('3rd Year');
      expect(updateRows.find((r) => r.schoolId === '912399991')?.action).toBe('CREATED');
    });

    it('serves the Type A report endpoints (batch list + detail)', async () => {
      const listRes = await request(app)
        .get('/api/v1/reports/import-batches')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.status).toBe(200);
      const hit = (listRes.body as Array<{ id: string; fileName: string; createdCount: number }>).find(
        (b) => b.fileName === IMPORT_LOG_FILE
      );
      expect(hit).toBeTruthy();
      expect(hit!.createdCount).toBe(2);

      const detailRes = await request(app)
        .get(`/api/v1/reports/import-batches/${hit!.id}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(detailRes.status).toBe(200);
      expect(detailRes.body.rows).toHaveLength(2);
      expect(detailRes.body.rows[0].action).toBe('CREATED');

      const missingRes = await request(app)
        .get('/api/v1/reports/import-batches/does-not-exist')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(missingRes.status).toBe(404);
    });

    it('serves the Type B grand-table ledgers', async () => {
      const res = await request(app)
        .get('/api/v1/reports/ledgers')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);

      const body = res.body as {
        activeTerm: string;
        students: Array<{ schoolId: string; name: string }>;
        roster: Array<{ schoolId: string; progressedReqs: number; totalReqs: number }>;
        memberships: unknown[];
        violations: unknown[];
        docSubmissions: unknown[];
        clearances: unknown[];
        imports: Array<{ fileName: string; createdCount: number }>;
      };

      expect(body.activeTerm).toContain('2025-2026');
      // the two students created by the import suite
      for (const id of IMPORTED_IDS) {
        expect(body.students.some((s) => s.schoolId === id)).toBe(true);
      }
      // The active term now has official enrollment rows from this suite, so
      // the student list is enrollment-backed rather than requirement-backed.
      expect(body.roster.length).toBeGreaterThanOrEqual(IMPORTED_IDS.length);
      for (const id of IMPORTED_IDS) {
        const enrolledRow = body.roster.find((r) => r.schoolId === id);
        expect(enrolledRow).toBeTruthy();
        expect(enrolledRow!.totalReqs).toBeGreaterThan(0);
      }
      // imports ledger includes the batch from this suite
      expect(body.imports.some((b) => b.fileName === IMPORT_LOG_FILE)).toBe(true);
      expect(Array.isArray(body.memberships)).toBe(true);
      expect(Array.isArray(body.violations)).toBe(true);
      expect(Array.isArray(body.docSubmissions)).toBe(true);
      expect(Array.isArray(body.clearances)).toBe(true);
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
        .send({ validRecords: records, fileName: 'revalidation_reject.csv', termId: activeTermId });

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
            termId: activeTermId,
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

  describe('name discrepancy resolutions', () => {
    const UPDATE_SID = '912399770';
    const ALIAS_SID = '912399771';
    const FLAG_SID = '912399772';
    const NEW_SID = '912399773';
    const UNRESOLVED_SID = '912399774';
    const REALIAS_SID = '912399775';
    const SCRATCH_IDS = [UPDATE_SID, ALIAS_SID, FLAG_SID, NEW_SID, UNRESOLVED_SID, REALIAS_SID];
    const SCRATCH_FILES = [
      'resolution_update.csv',
      'resolution_alias.csv',
      'resolution_flag.csv',
      'resolution_unresolved.csv',
      'resolution_realias.csv',
    ];

    async function createStudent(schoolId: string, firstName: string, lastName: string) {
      const user = await prisma.user.create({
        data: { loginId: schoolId, passwordHash: 'x', role: 'STUDENT' },
      });
      await prisma.profile.create({
        data: { userId: user.id, schoolId, firstName, lastName },
      });
      return user;
    }

    const row = (schoolId: string, firstName: string, lastName: string) => ({
      schoolId,
      firstName,
      lastName,
      course: 'BSIT',
      yearLevel: '1st Year',
      section: 'A',
      department: 'General Academic',
      campus: 'San Jose',
    });

    afterAll(async () => {
      await prisma.user.deleteMany({ where: { loginId: { in: SCRATCH_IDS } } });
      for (const sid of SCRATCH_IDS) {
        await prisma.auditLog.deleteMany({
          where: {
            OR: [
              { action: 'NAME_DISCREPANCY_RESOLVED', payloadDelta: { path: ['schoolId'], equals: sid } },
              { action: 'NAME_DISCREPANCY_FLAGGED', payloadDelta: { path: ['schoolId'], equals: sid } },
            ],
          },
        });
      }
      for (const file of SCRATCH_FILES) {
        await prisma.auditLog.deleteMany({
          where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: file } },
        });
      }
      await prisma.importBatch.deleteMany({ where: { fileName: { in: SCRATCH_FILES } } });
    });

    it('UPDATE_PROFILE_NAME renames the profile and keeps the old name as an alias', async () => {
      await createStudent(UPDATE_SID, 'Juan', 'Dela');

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [row(UPDATE_SID, 'Juan', 'Cruz')],
          fileName: 'resolution_update.csv',
          resolutions: [{ schoolId: UPDATE_SID, action: 'UPDATE_PROFILE_NAME' }],
          termId: activeTermId,
        });

      expect(res.status).toBe(200);
      expect(res.body.importedCount).toBe(0);
      expect(res.body.updatedCount).toBe(1);
      expect(res.body.flaggedCount).toBe(0);
      expect(res.body.message).toContain('existing student(s) updated');

      const prof = await prisma.profile.findUnique({ where: { schoolId: UPDATE_SID } });
      expect(prof?.firstName).toBe('Juan');
      expect(prof?.lastName).toBe('Cruz');
      expect((prof?.aliasList as unknown as string[]) ?? []).toContain('Juan Dela');

      const audit = await prisma.auditLog.findFirst({
        where: { action: 'NAME_DISCREPANCY_RESOLVED', payloadDelta: { path: ['schoolId'], equals: UPDATE_SID } },
      });
      expect(audit).toBeTruthy();
      expect((audit?.payloadDelta as { resolutionAction?: string }).resolutionAction).toBe('UPDATE_PROFILE_NAME');
    });

    it('KEEP_BOTH_AS_ALIAS keeps the DB name and records the file name as an alias', async () => {
      await createStudent(ALIAS_SID, 'Maria', 'Santos');

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [row(ALIAS_SID, 'Maria', 'San')],
          fileName: 'resolution_alias.csv',
          resolutions: [{ schoolId: ALIAS_SID, action: 'KEEP_BOTH_AS_ALIAS' }],
          termId: activeTermId,
        });

      expect(res.status).toBe(200);
      expect(res.body.importedCount).toBe(0);
      expect(res.body.updatedCount).toBe(1);
      expect(res.body.flaggedCount).toBe(0);

      const prof = await prisma.profile.findUnique({ where: { schoolId: ALIAS_SID } });
      expect(prof?.firstName).toBe('Maria');
      expect(prof?.lastName).toBe('Santos');
      expect((prof?.aliasList as unknown as string[]) ?? []).toContain('Maria San');

      const audit = await prisma.auditLog.findFirst({
        where: { action: 'NAME_DISCREPANCY_RESOLVED', payloadDelta: { path: ['schoolId'], equals: ALIAS_SID } },
      });
      expect((audit?.payloadDelta as { resolutionAction?: string }).resolutionAction).toBe('KEEP_BOTH_AS_ALIAS');
    });

    it('FLAG_FOR_SAS_REVIEW excludes the row but lets the rest import, and audits the flag', async () => {
      await createStudent(FLAG_SID, 'Pedro', 'Reyes');

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [
            row(FLAG_SID, 'Pedro', 'Rayes'),
            row(NEW_SID, 'Ada', 'Augusta'),
          ],
          fileName: 'resolution_flag.csv',
          resolutions: [{ schoolId: FLAG_SID, action: 'FLAG_FOR_SAS_REVIEW', incomingName: 'Pedro Rayes' }],
          termId: activeTermId,
        });

      expect(res.status).toBe(200);
      expect(res.body.importedCount).toBe(1);
      expect(res.body.updatedCount).toBe(0);
      expect(res.body.flaggedCount).toBe(1);
      expect(res.body.message).toContain('1 name mismatch(es) flagged for SAS review');

      const prof = await prisma.profile.findUnique({ where: { schoolId: FLAG_SID } });
      expect(prof?.firstName).toBe('Pedro'); // untouched
      expect(prof?.lastName).toBe('Reyes');

      const flaggedAudit = await prisma.auditLog.findFirst({
        where: { action: 'NAME_DISCREPANCY_FLAGGED', payloadDelta: { path: ['schoolId'], equals: FLAG_SID } },
      });
      expect(flaggedAudit).toBeTruthy();
      expect((flaggedAudit?.payloadDelta as { incomingName?: string }).incomingName).toBe('Pedro Rayes');

      const resolvedAudit = await prisma.auditLog.findFirst({
        where: { action: 'NAME_DISCREPANCY_RESOLVED', payloadDelta: { path: ['schoolId'], equals: FLAG_SID } },
      });
      expect(resolvedAudit).toBeNull();
    });

    it('rejects an unresolved name mismatch with 400 and writes nothing', async () => {
      await createStudent(UNRESOLVED_SID, 'Nina', 'Poco');

      const res = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [row(UNRESOLVED_SID, 'Nina', 'Pico')],
          fileName: 'resolution_unresolved.csv',
          termId: activeTermId,
        });

      expect(res.status).toBe(400);
      expect(res.body.invalidCount).toBe(1);
      expect(res.body.invalidRecords[0].schoolId).toBe(UNRESOLVED_SID);
      expect(res.body.invalidRecords[0].errors[0]).toContain('Name mismatch');

      const noAudit = await prisma.auditLog.findFirst({
        where: { action: 'DATA_IMPORT_BATCH', payloadDelta: { path: ['fileName'], equals: 'resolution_unresolved.csv' } },
      });
      expect(noAudit).toBeNull();
    });

    it('does not re-flag a name that was previously recorded as an alias', async () => {
      await createStudent(REALIAS_SID, 'Rina', 'Torres');

      const firstRes = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [row(REALIAS_SID, 'Rina', 'Torre')],
          fileName: 'resolution_realias.csv',
          resolutions: [{ schoolId: REALIAS_SID, action: 'KEEP_BOTH_AS_ALIAS' }],
          termId: activeTermId,
        });
      expect(firstRes.status).toBe(200);
      expect(firstRes.body.updatedCount).toBe(1);

      const prof = await prisma.profile.findUnique({ where: { schoolId: REALIAS_SID } });
      expect((prof?.aliasList as unknown as string[]) ?? []).toContain('Rina Torre');

      // Re-importing the same roster file (alias name) must not block or re-flag.
      const secondRes = await request(app)
        .post('/api/v1/data-integration/execute-import')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          validRecords: [row(REALIAS_SID, 'Rina', 'Torre')],
          fileName: 'resolution_realias.csv',
          termId: activeTermId,
        });

      expect(secondRes.status).toBe(200);
      expect(secondRes.body.updatedCount).toBe(1);
      expect(secondRes.body.flaggedCount).toBe(0);

      const after = await prisma.profile.findUnique({ where: { schoolId: REALIAS_SID } });
      expect(after?.firstName).toBe('Rina');
      expect(after?.lastName).toBe('Torres');
      expect((after?.aliasList as unknown as string[]) ?? []).toContain('Rina Torre');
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
