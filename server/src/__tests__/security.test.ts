import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';
import { isHashedPassword, verifyPassword } from '../lib/password.js';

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

  it('lets SAS activate a self-registered account, after which the student can sign in', async () => {
    const stored = await prisma.user.findUnique({ where: { loginId: `REG-${registrationSuffix}` } });
    expect(stored).not.toBeNull();

    const before = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: `REG-${registrationSuffix}`, password: 'password123' });
    expect(before.status).toBe(403);
    expect(before.body.isPendingVerification).toBe(true);

    const verified = await request(app)
      .post(`/api/v1/students/${stored!.id}/verify-account`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(verified.status).toBe(200);

    const after = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: `REG-${registrationSuffix}`, password: 'password123' });
    expect(after.status).toBe(200);
    expect(after.body.user.profile.schoolId).toBe(`REG-${registrationSuffix}`);
  });
});

// Students whose records were encoded by the university (imports, SAS encoding)
// have no email or password. Registration must match them and ask for
// confirmation instead of creating a duplicate account.
describe('Student self-registration against an existing unclaimed record', () => {
  const claimSuffix = `${Date.now()}-${Math.floor(Math.random() * 10_000)}`;
  const claimId = `CLAIM-${claimSuffix}`;
  const claimEmail = `claim.${claimSuffix}@omsc.edu.ph`;

  const payload = (overrides: Record<string, unknown> = {}) => ({
    schoolId: claimId,
    firstName: 'Jose',
    lastName: 'Rizal',
    email: claimEmail,
    birthdate: '2000-06-19',
    course: 'BSIT',
    yearLevel: '1st Year',
    section: 'A',
    campus: 'Mamburao',
    password: 'newpassword1',
    ...overrides,
  });

  async function createUnclaimedRecord(schoolId: string, firstName: string, lastName: string) {
    const record = await prisma.user.create({
      data: {
        loginId: schoolId,
        passwordHash: 'password123',
        role: 'STUDENT',
        profile: {
          create: { schoolId, firstName, lastName, course: 'BSIT', status: 'ACTIVE' },
        },
      },
    });
    createdRegistrationIds.push(record.id);
    return record;
  }

  beforeAll(async () => {
    await createUnclaimedRecord(claimId, 'Jose', 'Rizal');
  });

  it('asks for confirmation instead of creating a duplicate account', async () => {
    const res = await request(app).post('/api/v1/auth/register-student').send(payload());

    expect(res.status).toBe(200);
    expect(res.body.requiresConfirmation).toBe(true);
    expect(res.body.recordName).toBe('Jose Rizal');
    expect(await prisma.user.count({ where: { loginId: claimId } })).toBe(1);
  });

  it('rejects a typed student ID that does not match', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ confirmExistingRecord: true, confirmSchoolId: 'WRONG-ID' }));

    expect(res.status).toBe(400);
  });

  it('links the confirmed account to the existing record and keeps it pending SAS verification', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ confirmExistingRecord: true, confirmSchoolId: claimId }));

    expect(res.status).toBe(201);
    expect(res.body.claimedExistingRecord).toBe(true);

    const record = await prisma.user.findUnique({
      where: { loginId: claimId },
      include: { profile: true },
    });
    expect(record).not.toBeNull();
    expect(record!.isActive).toBe(false);
    expect(isHashedPassword(record!.passwordHash)).toBe(true);
    expect(verifyPassword('newpassword1', record!.passwordHash)).toBe(true);
    expect(record!.profile?.email).toBe(claimEmail);
    expect(record!.profile?.bio).toContain('Birthdate: 2000-06-19');
    expect(await prisma.user.count({ where: { loginId: claimId } })).toBe(1);
  });

  it('refuses a record whose name belongs to a different person', async () => {
    const otherId = `CLAIM-OTHER-${claimSuffix}`;
    await createUnclaimedRecord(otherId, 'Andres', 'Bonifacio');

    const res = await request(app)
      .post('/api/v1/auth/register-student')
      .send(payload({ schoolId: otherId, email: `other.${claimSuffix}@omsc.edu.ph` }));

    expect(res.status).toBe(409);
  });

  it('blocks sign-in for an encoded record still on the default password', async () => {
    const blockedId = `CLAIM-LOGIN-${claimSuffix}`;
    await createUnclaimedRecord(blockedId, 'Apolinario', 'Mabini');

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: blockedId, password: 'password123' });

    expect(res.status).toBe(403);
    expect(res.body.requiresAccountClaim).toBe(true);
  });

  it('keeps a claimed account pending until SAS verifies the physical ID, then allows sign-in', async () => {
    const claimed = await prisma.user.findUnique({ where: { loginId: claimId } });
    expect(claimed).not.toBeNull();

    const before = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: claimId, password: 'newpassword1' });
    expect(before.status).toBe(403);
    expect(before.body.isPendingVerification).toBe(true);

    const verified = await request(app)
      .post(`/api/v1/students/${claimed!.id}/verify-account`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(verified.status).toBe(200);

    const after = await request(app)
      .post('/api/v1/auth/login')
      .send({ loginId: claimId, password: 'newpassword1' });
    expect(after.status).toBe(200);
    expect(after.body.user.profile.schoolId).toBe(claimId);
  });
});
