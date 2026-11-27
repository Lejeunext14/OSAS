import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

const ADMIN_ID = 'ADM555SUPV';
const ADMIN_PASS = 'password789';
const STUDENT_ID = '913777001';
const AUTO_STUDENT_ID = '913777002';
const SECTION_NAME = 'E2E-9';
const AUTO_SECTION_NAME = 'AUTO-1';
const YEAR_NAME = '2031-2032';
const FILE_NAME = 'settings_e2e.xlsx';

let adminToken = '';
let termId = '';
let sectionId = '';
let yearId = '';

beforeAll(async () => {
  const login = await request(app).post('/api/v1/auth/login').send({ loginId: ADMIN_ID, password: ADMIN_PASS });
  expect(login.status).toBe(200);
  adminToken = login.body.token;
  const term = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  termId = term!.id;
});

afterAll(async () => {
  await prisma.archiveDocument.deleteMany({ where: { category: 'Data Import' } });
  await prisma.importBatch.deleteMany({ where: { fileName: FILE_NAME } });
  await prisma.auditLog.deleteMany({ where: { payloadDelta: { path: ['fileName'], equals: FILE_NAME } } });
  await prisma.user.deleteMany({ where: { loginId: { in: [STUDENT_ID, AUTO_STUDENT_ID] } } });
  if (sectionId) await prisma.section.deleteMany({ where: { id: sectionId } });
  await prisma.section.deleteMany({ where: { name: AUTO_SECTION_NAME } });
  if (yearId) await prisma.academicYear.deleteMany({ where: { id: yearId } });
  await prisma.$disconnect();
});

describe('Settings sections + academic years drive the import flow', () => {
  it('serves the section list publicly for the registration form', async () => {
    // Start from an empty table so this asserts the route's default A–D seeding
    // rather than whatever an earlier test file happened to leave behind.
    await prisma.section.deleteMany();
    const res = await request(app).get('/api/v1/settings/sections');
    expect(res.status).toBe(200);
    const names = (res.body as Array<{ name: string }>).map((s) => s.name);
    expect(names).toEqual(expect.arrayContaining(['A', 'B', 'C', 'D']));
  });

  it('creates a section and an academic year from Settings', async () => {
    const s = await request(app)
      .post('/api/v1/settings/sections')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: SECTION_NAME });
    expect(s.status).toBe(201);
    sectionId = s.body.id;

    const y = await request(app)
      .post('/api/v1/settings/academic-years')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ year: YEAR_NAME });
    expect(y.status).toBe(201);
    yearId = y.body.id;

    const publicSections = await request(app).get('/api/v1/settings/sections');
    expect((publicSections.body as Array<{ name: string }>).map((x) => x.name)).toContain(SECTION_NAME);
    const years = await request(app)
      .get('/api/v1/settings/academic-years')
      .set('Authorization', `Bearer ${adminToken}`);
    expect((years.body as Array<{ year: string }>).map((x) => x.year)).toContain(YEAR_NAME);
  });

  it('imports a new .xlsx record using the configured section', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students');
    ws.addRow(['SchoolID', 'First Name', 'Last Name', 'Course', 'Year Level', 'Section', 'Campus']);
    ws.addRow([STUDENT_ID, 'Config', 'Section', 'BSIT', '1st Year', SECTION_NAME, 'San Jose']);
    const buffer = await wb.xlsx.writeBuffer();

    const preview = await request(app)
      .post('/api/v1/data-integration/validate')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', buffer as unknown as Buffer, {
        filename: FILE_NAME,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    expect(preview.status).toBe(200);
    expect(preview.body.validCount).toBe(1);
    expect(preview.body.records[0].section).toBe(SECTION_NAME);

    const exec = await request(app)
      .post('/api/v1/data-integration/execute-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ validRecords: preview.body.records, fileName: FILE_NAME, termId });
    expect(exec.status).toBe(200);
    expect(exec.body.importedCount).toBe(1);

    const user = await prisma.user.findUnique({ where: { loginId: STUDENT_ID }, include: { profile: true } });
    expect(user?.profile?.section).toBe(SECTION_NAME);

    const enrollment = await prisma.enrollmentRecord.findFirst({ where: { studentId: user!.id, termId } });
    expect(enrollment?.section).toBe(SECTION_NAME);
  });

  it('filters the roster by the imported/configured section', async () => {
    const res = await request(app)
      .get(`/api/v1/students?section=${encodeURIComponent(SECTION_NAME)}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const students = res.body.students ?? res.body;
    expect(Array.isArray(students)).toBe(true);
    const match = (students as Array<{ studentId: string; section?: string }>).find((s) => s.studentId === STUDENT_ID);
    expect(match).toBeTruthy();
    expect(match?.section).toBe(SECTION_NAME);
  });

  it('auto-registers a section from the sheet that is not in Settings yet', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students');
    ws.addRow(['SchoolID', 'First Name', 'Last Name', 'Course', 'Year Level', 'Section', 'Campus']);
    ws.addRow([AUTO_STUDENT_ID, 'Auto', 'Section', 'BSIT', '1st Year', 'auto-1', 'San Jose']);
    const buffer = await wb.xlsx.writeBuffer();

    const preview = await request(app)
      .post('/api/v1/data-integration/validate')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('file', buffer as unknown as Buffer, {
        filename: FILE_NAME,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
    expect(preview.status).toBe(200);
    expect(preview.body.records[0].section).toBe(AUTO_SECTION_NAME);

    const exec = await request(app)
      .post('/api/v1/data-integration/execute-import')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ validRecords: preview.body.records, fileName: FILE_NAME, termId });
    expect(exec.status).toBe(200);
    expect(exec.body.importedCount).toBe(1);

    const section = await prisma.section.findUnique({ where: { name: AUTO_SECTION_NAME } });
    expect(section?.isActive).toBe(true);

    const user = await prisma.user.findUnique({ where: { loginId: AUTO_STUDENT_ID }, include: { profile: true } });
    expect(user?.profile?.section).toBe(AUTO_SECTION_NAME);
  });
});
