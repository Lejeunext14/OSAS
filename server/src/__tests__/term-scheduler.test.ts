import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import {
  deriveNextTerm,
  computeTermDates,
  generateFullYear,
  autoAdvanceActiveTerm,
} from '../services/termScheduler.service.js';
import { SemesterTerm, ReqStatus } from '@prisma/client';

// ---------------------------------------------------------------------------
// Spec: spec/term-scheduler.feature.md
// Test matrix at the bottom of the feature file.
// ---------------------------------------------------------------------------

let adminToken = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

/** Creates a throwaway past-active-term + successor pair and returns IDs. */
async function createTestAdvancePair() {
  const past = await prisma.academicTerm.create({
    data: {
      academicYear: '1999-2000',
      term: SemesterTerm.FIRST_SEMESTER,
      startDate: new Date('1999-08-01'),
      endDate: new Date('1999-12-31'),
      isActive: true,
    },
  });
  const next = await prisma.academicTerm.create({
    data: {
      academicYear: '1999-2000',
      term: SemesterTerm.SECOND_SEMESTER,
      startDate: new Date('2000-01-01'),
      endDate: new Date('2000-05-31'),
    },
  });
  return { past, next };
}

let originalActiveTermId = '';

const TMP_YEAR = '2099-2100';

beforeAll(async () => {
  const active = await prisma.academicTerm.findFirst({ where: { isActive: true } });
  originalActiveTermId = active?.id ?? '';
});

async function deactivateAllAndRestoreOriginal() {
  await prisma.academicTerm.updateMany({ data: { isActive: false } });
  if (originalActiveTermId) {
    await prisma.academicTerm.update({
      where: { id: originalActiveTermId },
      data: { isActive: true },
    });
  }
}

beforeEach(async () => {
  // remove any junk from previous runs
  await prisma.academicTerm.deleteMany({
    where: {
      OR: [
        { academicYear: '1999-2000' },
        { academicYear: { startsWith: 'future' } },
        { academicYear: TMP_YEAR },
        { academicYear: '2088-2089' },
        { academicYear: '2098-2099' },
      ],
    },
  });
});

afterAll(async () => {
  await prisma.academicTerm.deleteMany({
    where: {
      OR: [
        { academicYear: '1999-2000' },
        { academicYear: { startsWith: 'future' } },
        { academicYear: TMP_YEAR },
        { academicYear: '2088-2089' },
        { academicYear: '2098-2099' },
      ],
    },
  });
  await deactivateAllAndRestoreOriginal();
});

describe('Term scheduler — deriveNextTerm chain', () => {
  it('FIRST → SECOND (same academic year)', () => {
    expect(deriveNextTerm('2025-2026', SemesterTerm.FIRST_SEMESTER)).toEqual({
      academicYear: '2025-2026',
      term: SemesterTerm.SECOND_SEMESTER,
    });
  });

  it('SECOND → SUMMER (same academic year)', () => {
    expect(deriveNextTerm('2025-2026', SemesterTerm.SECOND_SEMESTER)).toEqual({
      academicYear: '2025-2026',
      term: SemesterTerm.SUMMER,
    });
  });

  it('SUMMER → next-year FIRST (academic year rollover)', () => {
    expect(deriveNextTerm('2025-2026', SemesterTerm.SUMMER)).toEqual({
      academicYear: '2026-2027',
      term: SemesterTerm.FIRST_SEMESTER,
    });
  });

  it('advances across a decade boundary', () => {
    expect(deriveNextTerm('2099-2100', SemesterTerm.SUMMER)).toEqual({
      academicYear: '2100-2101',
      term: SemesterTerm.FIRST_SEMESTER,
    });
  });
});

describe('Term scheduler — computeTermDates', () => {
  it('assigns PH-calendar start/end per term', () => {
    const first = computeTermDates('2025-2026', SemesterTerm.FIRST_SEMESTER);
    expect(first.startDate.toISOString().startsWith('2025-08-01')).toBe(true);
    expect(first.endDate.toISOString().startsWith('2025-12-31')).toBe(true);

    const second = computeTermDates('2025-2026', SemesterTerm.SECOND_SEMESTER);
    expect(second.startDate.toISOString().startsWith('2026-01-01')).toBe(true);
    expect(second.endDate.toISOString().startsWith('2026-05-31')).toBe(true);

    const summer = computeTermDates('2025-2026', SemesterTerm.SUMMER);
    expect(summer.startDate.toISOString().startsWith('2026-05-01')).toBe(true);
    expect(summer.endDate.toISOString().startsWith('2026-07-31')).toBe(true);
  });
});

describe('Term scheduler — generateFullYear', () => {
  it('creates all 3 terms for a year, leaves existing untouched, is idempotent', async () => {
    const created = await generateFullYear('2088-2089');
    expect(created).toBe(3);

    const first = await prisma.academicTerm.findUnique({
      where: { academicYear_term: { academicYear: '2088-2089', term: SemesterTerm.FIRST_SEMESTER } },
    });
    const second = await prisma.academicTerm.findUnique({
      where: { academicYear_term: { academicYear: '2088-2089', term: SemesterTerm.SECOND_SEMESTER } },
    });
    const summer = await prisma.academicTerm.findUnique({
      where: { academicYear_term: { academicYear: '2088-2089', term: SemesterTerm.SUMMER } },
    });

    expect(first).not.toBeNull();
    expect(second).not.toBeNull();
    expect(summer).not.toBeNull();
    expect(first?.isActive).toBe(false);
    expect(second?.isActive).toBe(false);
    expect(summer?.isActive).toBe(false);

    // idempotent re-run → 0 new rows, and the seed term is untouched
    const rerun = await generateFullYear('2088-2089');
    expect(rerun).toBe(0);

    const all = await prisma.academicTerm.findMany({
      where: { academicYear: '2088-2089' },
      select: { academicYear: true, term: true },
    });
    expect(all.length).toBe(3);

    const seedActive = await prisma.academicTerm.findMany({ where: { isActive: true } });
    expect(seedActive.length).toBe(1);
  });
});

describe('Term scheduler — autoAdvanceActiveTerm', () => {
  async function setupIsolatedActivePair() {
    // Deactivate every term so the only active one is our throwaway pair.
    await prisma.academicTerm.updateMany({ data: { isActive: false } });
    const { past, next } = await createTestAdvancePair();
    return { past, next };
  }

  it('advances when the active term has ended, does nothing when ongoing', async () => {
    const { past, next } = await setupIsolatedActivePair();
    try {
      const result = await autoAdvanceActiveTerm();
      expect(result.advanced).toBe(true);
      expect(result.activeTermId).toBe(next.id);
      expect(result.previousTermId).toBe(past.id);

      const after = await prisma.academicTerm.findUnique({ where: { id: past.id } });
      expect(after?.isActive).toBe(false);

      // ongoing term remains: past already inactive now; make next active
      await prisma.academicTerm.update({ where: { id: next.id }, data: { isActive: true } });
      await prisma.academicTerm.update({
        where: { id: next.id },
        data: { endDate: new Date('2999-12-31') },
      });
      const noAdvance = await autoAdvanceActiveTerm();
      expect(noAdvance.advanced).toBe(false);
      const nextAfter = await prisma.academicTerm.findUnique({ where: { id: next.id } });
      expect(nextAfter?.isActive).toBe(true);
    } finally {
      await prisma.academicTerm.deleteMany({ where: { academicYear: '1999-2000' } });
      await deactivateAllAndRestoreOriginal();
    }
  });

  it('provisions requirements only for students officially enrolled in the successor term', async () => {
    const { next } = await setupIsolatedActivePair();
    try {
      const students = await prisma.user.findMany({
        where: {
          role: 'STUDENT',
          isActive: true,
          profile: { status: 'ACTIVE', course: { not: null } },
        },
        include: { profile: true },
        orderBy: { loginId: 'asc' },
        take: 2,
      });
      expect(students.length).toBeGreaterThanOrEqual(2);
      const [enrolled, notEnrolled] = students;

      await prisma.enrollmentRecord.create({
        data: {
          studentId: enrolled.id,
          termId: next.id,
          course: enrolled.profile!.course!,
          yearLevel: enrolled.profile?.yearLevel || '1st Year',
          section: enrolled.profile?.section || 'A',
          isEnrolled: true,
          approvalStatus: 'APPROVED',
          idValidatedAt: new Date(),
          source: 'LATE_ENROLLMENT',
        },
      });

      const result = await autoAdvanceActiveTerm();
      expect(result.advanced).toBe(true);

      const enrolledRows = await prisma.studentRequirement.findMany({
        where: { studentId: enrolled.id, termId: next.id },
      });
      expect(enrolledRows.length).toBeGreaterThan(0);
      expect(enrolledRows.every((r) => r.status === ReqStatus.PENDING)).toBe(true);

      const notEnrolledRows = await prisma.studentRequirement.findMany({
        where: { studentId: notEnrolled.id, termId: next.id },
      });
      expect(notEnrolledRows).toHaveLength(0);
    } finally {
      await prisma.studentRequirement.deleteMany({ where: { termId: next.id } });
      await prisma.enrollmentRecord.deleteMany({ where: { termId: next.id } });
      await prisma.academicTerm.deleteMany({ where: { academicYear: '1999-2000' } });
      await deactivateAllAndRestoreOriginal();
    }
  });
});

describe('Terms API — POST /terms + edit + generate + activation', () => {
  it('creates a term as admin with explicit months (201)', async () => {
    adminToken = adminToken || (await loginAs('ADM555SUPV', 'password789'));
    const res = await request(app)
      .post('/api/v1/terms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        academicYear: TMP_YEAR,
        term: 'SECOND_SEMESTER',
        startDate: '2099-01-01T00:00:00.000Z',
        endDate: '2099-05-31T00:00:00.000Z',
      });
    expect(res.status).toBe(201);
    expect(res.body.academicYear).toBe(TMP_YEAR);
    expect(res.body.isActive).toBe(false);
    expect(res.body.startDate).toMatch(/^2099-01-01/);
    expect(res.body.endDate).toMatch(/^2099-05-31/);
    await prisma.academicTerm.deleteMany({ where: { academicYear: TMP_YEAR } });
  });

  it('backs up defaults from the PH calendar when dates are omitted', async () => {
    const res = await request(app)
      .post('/api/v1/terms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ academicYear: TMP_YEAR, term: 'FIRST_SEMESTER' });
    expect(res.status).toBe(201);
    expect(res.body.startDate).toMatch(/^2099-08-01/);
    expect(res.body.endDate).toMatch(/^2099-12-31/);
    await prisma.academicTerm.deleteMany({ where: { academicYear: TMP_YEAR } });
  });

  it('rejects term creation by a student (403)', async () => {
    const token = await loginAs('903111222', 'password123');
    const res = await request(app)
      .post('/api/v1/terms')
      .set('Authorization', `Bearer ${token}`)
      .send({ academicYear: TMP_YEAR, term: 'SECOND_SEMESTER' });
    expect(res.status).toBe(403);
  });

  it('returns 409 when creating a duplicate term', async () => {
    const term = await prisma.academicTerm.findFirst();
    const res = await request(app)
      .post('/api/v1/terms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ academicYear: term!.academicYear, term: term!.term });
    expect(res.status).toBe(409);
  });

  it('generate-year creates all 3 terms as admin', async () => {
    const res = await request(app)
      .post('/api/v1/terms/generate-year')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ academicYear: '2088-2089' });
    expect(res.status).toBe(200);
    expect(res.body.created).toBe(3);
    expect(Array.isArray(res.body.terms)).toBe(true);

    const count = await prisma.academicTerm.count({ where: { academicYear: '2088-2089' } });
    expect(count).toBe(3);
    await prisma.academicTerm.deleteMany({ where: { academicYear: '2088-2089' } });
  });

  it('edits an existing term via PATCH', async () => {
    const created = await prisma.academicTerm.create({
      data: {
        academicYear: TMP_YEAR,
        term: 'SUMMER',
        startDate: new Date('2099-05-01'),
        endDate: new Date('2099-07-31'),
      },
    });
    try {
      const res = await request(app)
        .patch(`/api/v1/terms/${created.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          academicYear: '2098-2099',
          term: 'SECOND_SEMESTER',
          endDate: '2099-06-15T00:00:00.000Z',
        });
      expect(res.status).toBe(200);
      expect(res.body.academicYear).toBe('2098-2099');
      expect(res.body.term).toBe('SECOND_SEMESTER');
      expect(res.body.endDate).toMatch(/^2099-06-15/);
    } finally {
      await prisma.academicTerm.deleteMany({ where: { academicYear: '2098-2099' } });
    }
  });

  it('returns 409 when PATCHing to an existing (academicYear, term)', async () => {
    const existing = await prisma.academicTerm.findFirst();
    const target = await prisma.academicTerm.create({
      data: {
        academicYear: TMP_YEAR,
        term: 'SUMMER',
        startDate: new Date('2099-05-01'),
        endDate: new Date('2099-07-31'),
      },
    });
    try {
      const res = await request(app)
        .patch(`/api/v1/terms/${target.id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ academicYear: existing!.academicYear, term: existing!.term });
      expect(res.status).toBe(409);
    } finally {
      await prisma.academicTerm.deleteMany({ where: { academicYear: TMP_YEAR } });
    }
  });

  it('returns 404 when PATCHing a nonexistent term', async () => {
    const res = await request(app)
      .patch('/api/v1/terms/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ endDate: '2099-12-31T00:00:00.000Z' });
    expect(res.status).toBe(404);
  });

  it('keeps existing exclusive-activation behavior', async () => {
    const created = await prisma.academicTerm.create({
      data: {
        academicYear: TMP_YEAR,
        term: 'SUMMER',
        startDate: new Date('2099-05-01'),
        endDate: new Date('2099-07-31'),
      },
    });

    const original = await prisma.academicTerm.findFirst({ where: { isActive: true } });
    try {
      const res = await request(app)
        .patch(`/api/v1/terms/${created.id}/activate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.isActive).toBe(true);

      const activeIds = (await prisma.academicTerm.findMany({ select: { id: true, isActive: true } }))
        .filter((t) => t.isActive)
        .map((t) => t.id);
      expect(activeIds).toEqual([created.id]);
    } finally {
      await request(app)
        .patch(`/api/v1/terms/${original!.id}/activate`)
        .set('Authorization', `Bearer ${adminToken}`);
      await prisma.academicTerm.deleteMany({ where: { academicYear: TMP_YEAR } });
    }
  });
});