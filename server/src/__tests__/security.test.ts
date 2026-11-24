import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

let adminToken = '';
let studentToken = '';
const registrationSuffix = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
const createdRegistrationIds: string[] = [];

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
  if (createdRegistrationIds.length > 0) {
    await prisma.auditLog.deleteMany({
      where: { targetEntity: 'User', targetId: { in: createdRegistrationIds } },
    });
    await prisma.user.deleteMany({ where: { id: { in: createdRegistrationIds } } });
  }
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

describe('Student self-registration validation', () => {
  const payload = (overrides: Record<string, unknown> = {}) => ({
    schoolId: `REG-${registrationSuffix}`,
    firstName: 'Maria',
    lastName: "O'Neil",
    email: `self.registration.${registrationSuffix}@omsc.edu.ph`,
    birthdate: '2004-05-10',
    course: 'BSIT',
    yearLevel: '1st Year',
    section: 'A',
    campus: 'Mamburao',
    password: 'password123',
    ...overrides,
  });

  it('rejects malformed email, future birthdate, and oversized fields', async () => {
    const cases = [
      { email: 'not-an-email' },
      { birthdate: '2999-01-01' },
      { firstName: 'A'.repeat(101) },
      { password: 'p'.repeat(129) },
    ];

    for (const overrides of cases) {
      const res = await request(app)
        .post('/api/v1/auth/register-student')
        .send(payload(overrides));
      expect(res.status).toBe(400);
    }
  });

  it('registers with a normalized email bound to the profile', async () => {
    const email = `Self.Registration.${registrationSuffix}@OMSC.edu.ph`;
    const res = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ email }));

    expect(res.status).toBe(201);

    const stored = await prisma.user.findUnique({
      where: { loginId: `REG-${registrationSuffix}` },
      include: { profile: true },
    });
    expect(stored).not.toBeNull();
    createdRegistrationIds.push(stored!.id);
    expect(stored!.isActive).toBe(false);
    expect(stored!.profile?.email).toBe(email.toLowerCase());
    expect(stored!.profile?.bio).toContain('Birthdate: 2004-05-10');
  });

  it('rejects an email already linked to another account', async () => {
    const email = `duplicate.${registrationSuffix}@omsc.edu.ph`;
    const first = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ schoolId: `REG-A-${registrationSuffix}`, email }));
    expect(first.status).toBe(201);

    const stored = await prisma.user.findUnique({ where: { loginId: `REG-A-${registrationSuffix}` } });
    createdRegistrationIds.push(stored!.id);

    const second = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ schoolId: `REG-B-${registrationSuffix}`, email }));
    expect(second.status).toBe(409);
  });
});
