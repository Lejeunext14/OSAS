import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

let adminToken = '';
let studentToken = '';

async function loginAs(loginId: string, password: string): Promise<string> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return res.body.token as string;
}

// ---------------------------------------------------------------------------
// CSP violation collector — unauthenticated by design, browsers must be able
// to post reports from any page without a session.
// ---------------------------------------------------------------------------

beforeAll(async () => {
  adminToken = await loginAs('ADM555SUPV', 'password789');
  studentToken = await loginAs('903111222', 'password123');
});

afterAll(async () => {
  await prisma.cspViolation.deleteMany({ where: { blockedUri: { contains: 'probe.example' } } });
  await prisma.$disconnect();
});

describe('CSP report collector', () => {
  it('accepts a legacy report-uri payload (204)', async () => {
    const res = await request(app)
      .post('/api/v1/security/csp-report')
      .set('Content-Type', 'application/csp-report')
      .send(
        JSON.stringify({
          'csp-report': {
            'effective-directive': 'script-src',
            'blocked-uri': 'https://evil.example/x.js',
            'document-uri': 'https://omsc-sync.vercel.app/',
          },
        }),
      );

    expect(res.status).toBe(204);
  });

  it('accepts a Reporting API payload (204)', async () => {
    const res = await request(app)
      .post('/api/v1/security/csp-report')
      .set('Content-Type', 'application/reports+json')
      .send(
        JSON.stringify([
          {
            type: 'csp-violation',
            body: {
              effectiveDirective: 'img-src',
              blockedURL: 'https://evil.example/pixel.png',
              documentURL: 'https://omsc-sync.vercel.app/admin',
            },
          },
        ]),
      );

    expect(res.status).toBe(204);
  });

  it('persists a report and exposes it to admins only', async () => {
    const posted = await request(app)
      .post('/api/v1/security/csp-report')
      .set('Content-Type', 'application/csp-report')
      .send(
        JSON.stringify({
          'csp-report': {
            'effective-directive': 'connect-src',
            'blocked-uri': 'https://probe.example/socket',
            'document-uri': 'https://omsc-sync.vercel.app/admin',
          },
        }),
      );
    expect(posted.status).toBe(204);

    const stored = await prisma.cspViolation.findFirst({
      where: { blockedUri: 'https://probe.example/socket' },
    });
    expect(stored?.directive).toBe('connect-src');
    expect(stored?.documentUri).toBe('https://omsc-sync.vercel.app/admin');

    const unauthenticated = await request(app).get('/api/v1/security/csp-violations');
    expect(unauthenticated.status).toBe(401);

    const asStudent = await request(app)
      .get('/api/v1/security/csp-violations')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(asStudent.status).toBe(403);

    const asAdmin = await request(app)
      .get('/api/v1/security/csp-violations')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(asAdmin.status).toBe(200);
    expect(asAdmin.body.items.some((item: { blockedUri: string }) => item.blockedUri === 'https://probe.example/socket')).toBe(true);
  });

  it('does not fail on an unexpected body (204)', async () => {
    const res = await request(app)
      .post('/api/v1/security/csp-report')
      .set('Content-Type', 'application/json')
      .send({ hello: 'world' });

    expect(res.status).toBe(204);
  });
});
