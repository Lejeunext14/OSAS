import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { RuleEngineService, KNOWN_COURSES } from '../services/ruleEngine.service.js';
import {
  deriveNextTerm,
  computeTermDates,
  TERM_SCHEDULE,
} from '../services/termScheduler.service.js';
import { SemesterTerm } from '@prisma/client';

// ===========================================================================
// COMBINED TEST SUITE: UNIT & INTEGRATION TESTING
// System: OSAS
// Scope:
//   - Part 1: Unit Testing (Domain Services, Pure Functions, Business Rules)
//   - Part 2: Integration Testing (Express API Routes, PostgreSQL DB, RBAC)
// ===========================================================================

describe('Combined Test Suite: Unit & Integration', () => {
  // -------------------------------------------------------------------------
  // PART 1: UNIT TESTING
  // -------------------------------------------------------------------------
  describe('Part 1: Unit Testing — Pure Domain Logic & Business Rules', () => {
    describe('RuleEngineService - Course Recognition & Requirement Mapping', () => {
      it('recognizes all standard OMSC degree programs', () => {
        expect(RuleEngineService.isKnownCourse('BSIT')).toBe(true);
        expect(RuleEngineService.isKnownCourse('BEEd')).toBe(true);
        expect(RuleEngineService.isKnownCourse('BSBA-OM')).toBe(true);
        expect(RuleEngineService.isKnownCourse('BSBA-FM')).toBe(true);
        expect(RuleEngineService.isKnownCourse('BSOA')).toBe(true);
        expect(RuleEngineService.isKnownCourse('UNKNOWN_DEGREE')).toBe(false);
        expect(KNOWN_COURSES).toContain('BSIT');
      });

      it('returns administrative requirement codes for any valid course', () => {
        const bsitCodes = RuleEngineService.getRequiredCodesForCourse('BSIT');
        expect(bsitCodes).toContain('req_valid_id');
        expect(bsitCodes).toContain('req_class_slip');
        expect(bsitCodes).toContain('req_handbook');
        expect(bsitCodes).toContain('req_email_receipt');
        expect(bsitCodes).toContain('req_guidance');
        expect(bsitCodes).toContain('req_admission');
        expect(bsitCodes).toContain('req_medical');
        expect(bsitCodes).toContain('req_library');
        expect(bsitCodes).toContain('req_org_slip');
        expect(bsitCodes).toContain('req_ssg');
      });

      it('maps specific department requirement codes according to course curriculum', () => {
        const bsitCodes = RuleEngineService.getRequiredCodesForCourse('BSIT');
        expect(bsitCodes).toContain('req_padc');
        expect(bsitCodes).toContain('req_it_club');
        expect(bsitCodes).not.toContain('req_ymo');

        const beedCodes = RuleEngineService.getRequiredCodesForCourse('BEEd');
        expect(beedCodes).toContain('req_ymo');
        expect(beedCodes).toContain('req_edu_club');
        expect(beedCodes).not.toContain('req_padc');

        const bsoaCodes = RuleEngineService.getRequiredCodesForCourse('BSOA');
        expect(bsoaCodes).toContain('req_oeas');
        expect(bsoaCodes).not.toContain('req_it_club');
      });

      it('falls back to administrative codes when given an undefined or unknown course', () => {
        const fallbackCodes = RuleEngineService.getRequiredCodesForCourse('NON_EXISTENT');
        expect(fallbackCodes.length).toBe(10);
        expect(fallbackCodes).toContain('req_valid_id');
      });
    });

    describe('TermSchedulerService - Academic Cycle & Calendar Dates', () => {
      it('transitions correctly between semesters within the same academic year', () => {
        const nextFromFirst = deriveNextTerm('2025-2026', SemesterTerm.FIRST_SEMESTER);
        expect(nextFromFirst.academicYear).toBe('2025-2026');
        expect(nextFromFirst.term).toBe(SemesterTerm.SECOND_SEMESTER);

        const nextFromSecond = deriveNextTerm('2025-2026', SemesterTerm.SECOND_SEMESTER);
        expect(nextFromSecond.academicYear).toBe('2025-2026');
        expect(nextFromSecond.term).toBe(SemesterTerm.SUMMER);
      });

      it('advances the academic year label when rolling over from Summer to First Semester', () => {
        const nextFromSummer = deriveNextTerm('2025-2026', SemesterTerm.SUMMER);
        expect(nextFromSummer.academicYear).toBe('2026-2027');
        expect(nextFromSummer.term).toBe(SemesterTerm.FIRST_SEMESTER);
      });

      it('computes accurate UTC boundary dates for each academic term type', () => {
        const firstDates = computeTermDates('2025-2026', SemesterTerm.FIRST_SEMESTER);
        expect(firstDates.startDate.getUTCFullYear()).toBe(2025);
        expect(firstDates.startDate.getUTCMonth() + 1).toBe(TERM_SCHEDULE[SemesterTerm.FIRST_SEMESTER].startMonth);
        expect(firstDates.endDate.getUTCMonth() + 1).toBe(TERM_SCHEDULE[SemesterTerm.FIRST_SEMESTER].endMonth);

        const secondDates = computeTermDates('2025-2026', SemesterTerm.SECOND_SEMESTER);
        expect(secondDates.startDate.getUTCFullYear()).toBe(2026);
        expect(secondDates.startDate.getUTCMonth() + 1).toBe(1);

        const summerDates = computeTermDates('2025-2026', SemesterTerm.SUMMER);
        expect(summerDates.startDate.getUTCFullYear()).toBe(2026);
        expect(summerDates.startDate.getUTCMonth() + 1).toBe(5);
        expect(summerDates.endDate.getUTCMonth() + 1).toBe(7);
      });
    });
  });

  // -------------------------------------------------------------------------
  // PART 2: INTEGRATION TESTING
  // -------------------------------------------------------------------------
  describe('Part 2: Integration Testing — API Routes, Database & RBAC Workflows', () => {
    let adminToken = '';
    let studentToken = '';
    let orgToken = '';
    let studentId = '';
    let activeTermId = '';

    beforeAll(async () => {
      const adminRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: 'ADM555SUPV', password: 'password789' });
      expect(adminRes.status).toBe(200);
      adminToken = adminRes.body.token;

      const studentRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: '903111222', password: 'password123' });
      expect(studentRes.status).toBe(200);
      studentToken = studentRes.body.token;
      studentId = studentRes.body.user.id;

      const orgRes = await request(app)
        .post('/api/v1/auth/login')
        .send({ loginId: 'ORG-SSG', password: 'ssg123' });
      expect(orgRes.status).toBe(200);
      orgToken = orgRes.body.token;

      const termsRes = await request(app)
        .get('/api/v1/terms')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(termsRes.status).toBe(200);
      const active = termsRes.body.find((t: { isActive: boolean }) => t.isActive);
      activeTermId = active?.id || termsRes.body[0]?.id;
    });

    describe('Authentication & Session Integration', () => {
      it('authenticates valid credentials and rejects incorrect passwords', async () => {
        const failRes = await request(app)
          .post('/api/v1/auth/login')
          .send({ loginId: 'ADM555SUPV', password: 'incorrect_password_123' });
        expect(failRes.status).toBe(401);
        expect(failRes.body).toHaveProperty('error');
      });

      it('returns user session and profile via /auth/me for authenticated tokens', async () => {
        const res = await request(app)
          .get('/api/v1/auth/me')
          .set('Authorization', `Bearer ${studentToken}`);

        expect(res.status).toBe(200);
        expect(res.body.role).toBe('Student');
        expect(res.body.profile.schoolId).toBe('903111222');
      });

      it('enforces single active account and prevents another device from logging in', async () => {
        const testUserLogin = '903111333';
        const testUserPass = 'password123';

        // 1. Device A logs in successfully
        const deviceARes = await request(app)
          .post('/api/v1/auth/login')
          .send({ loginId: testUserLogin, password: testUserPass, deviceId: 'phone-device-a' });
        expect(deviceARes.status).toBe(200);
        expect(deviceARes.body).toHaveProperty('token');
        const deviceAToken = deviceARes.body.token;

        // 2. Device B tries to log in while Device A is active -> should be rejected with 409
        const deviceBConflictRes = await request(app)
          .post('/api/v1/auth/login')
          .send({ loginId: testUserLogin, password: testUserPass, deviceId: 'laptop-device-b' });
        expect(deviceBConflictRes.status).toBe(409);
        expect(deviceBConflictRes.body.error).toContain('currently active on another device');

        // 3. Same Device A can log in again / re-authenticate
        const deviceAReauth = await request(app)
          .post('/api/v1/auth/login')
          .send({ loginId: testUserLogin, password: testUserPass, deviceId: 'phone-device-a' });
        expect(deviceAReauth.status).toBe(200);

        // 4. Device A logs out
        const logoutRes = await request(app)
          .post('/api/v1/auth/logout')
          .set('Authorization', `Bearer ${deviceAToken}`);
        expect(logoutRes.status).toBe(200);

        // 5. Now Device B can log in successfully
        const deviceBSuccessRes = await request(app)
          .post('/api/v1/auth/login')
          .send({ loginId: testUserLogin, password: testUserPass, deviceId: 'laptop-device-b' });
        expect(deviceBSuccessRes.status).toBe(200);
        const deviceBToken = deviceBSuccessRes.body.token;

        // 6. Heartbeat from active device succeeds
        const heartbeatRes = await request(app)
          .post('/api/v1/auth/heartbeat')
          .set('Authorization', `Bearer ${deviceBToken}`);
        expect(heartbeatRes.status).toBe(200);
        expect(heartbeatRes.body.ok).toBe(true);

        // Clean up session for other tests
        await request(app)
          .post('/api/v1/auth/logout')
          .set('Authorization', `Bearer ${deviceBToken}`);
      });
    });

    describe('Clearance & Requirement Operations Integration', () => {
      it('retrieves student clearance requirements scoped to specified term', async () => {
        const res = await request(app)
          .get(`/api/v1/students/${studentId}?termId=${activeTermId}`)
          .set('Authorization', `Bearer ${studentToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body.requirements)).toBe(true);
        expect(res.body.requirements.length).toBeGreaterThan(0);
        expect(typeof res.body.progress).toBe('number');
        expect(['CLEARED', 'IN_PROGRESS', 'NEEDS_ATTENTION']).toContain(res.body.overallStatus);
      });

      it('allows an organization to verify its assigned requirement definition', async () => {
        const student = await prisma.user.findFirst({
          where: { loginId: '903111333' },
          include: { requirements: { include: { requirement: true } } },
        });
        expect(student).toBeDefined();

        const ssgReq = student!.requirements.find((r) => r.requirement.code === 'req_ssg');
        if (ssgReq) {
          const patchRes = await request(app)
            .patch(`/api/v1/students/${student!.id}/requirements/${ssgReq.id}`)
            .set('Authorization', `Bearer ${orgToken}`)
            .send({ status: 'CLEARED', remarks: 'Verified by SSG Officer' });

          expect(patchRes.status).toBe(200);
          expect(patchRes.body.status).toBe('CLEARED');
          expect(patchRes.body.remarks).toBe('Verified by SSG Officer');
        }
      });

      it('prevents an organization from verifying unauthorized requirements', async () => {
        const student = await prisma.user.findFirst({
          where: { loginId: '903111333' },
          include: { requirements: { include: { requirement: true } } },
        });
        const nonOrgReq = student!.requirements.find((r) => r.requirement.code === 'req_valid_id');
        if (nonOrgReq) {
          const patchRes = await request(app)
            .patch(`/api/v1/students/${student!.id}/requirements/${nonOrgReq.id}`)
            .set('Authorization', `Bearer ${orgToken}`)
            .send({ status: 'CLEARED', remarks: 'Unauthorized attempt' });

          expect(patchRes.status).toBe(403);
        }
      });
    });

    describe('Student Directory & Search Integration', () => {
      it('filters students by course and academic standing', async () => {
        const res = await request(app)
          .get('/api/v1/students?course=BSIT')
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
        for (const st of res.body) {
          expect(st.course).toBe('BSIT');
        }
      });

      it('searches students by schoolId keyword', async () => {
        const res = await request(app)
          .get('/api/v1/students?search=903111222')
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(Array.isArray(res.body)).toBe(true);
        const found = res.body.some((s: { studentId: string }) => s.studentId === '903111222');
        expect(found).toBe(true);
      });
    });
  });
});
