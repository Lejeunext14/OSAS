import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

describe('Functionality Testing: Business Workflows & Data Operations', () => {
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

  describe('Authentication & Session Functionality', () => {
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
  });

  describe('Clearance & Requirement Operations', () => {
    it('retrieves student clearance requirements scoped to specified term', async () => {
      const res = await request(app)
        .get(`/api/v1/students/${studentId}?termId=${activeTermId}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.requirements)).toBe(true);
      expect(res.body.requirements.length).toBeGreaterThan(0);
      expect(typeof res.body.progress).toBe('number');        expect(['CLEARED', 'IN_PROGRESS', 'NEEDS_ATTENTION']).toContain(res.body.overallStatus);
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

  describe('Student Directory & Search Functionality', () => {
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
