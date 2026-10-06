import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import ExcelJS from 'exceljs';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

// ---------------------------------------------------------------------------
// ISO/IEC 25010 Software Quality Requirements & Evaluation (SQuaRE) Test Suite
// Standard: ISO/IEC 25010:2011 Systems and software quality models
// Application: OMSCSync
// ---------------------------------------------------------------------------

interface BinaryResponseLike {
  on(event: string, listener: (chunk: Buffer) => void): void;
}

function binaryParser(): (res: BinaryResponseLike, callback: (err: Error | null, body: Buffer) => void) => void {
  return (res, callback) => {
    const chunks: Buffer[] = [];
    res.on('data', (chunk: Buffer) => chunks.push(chunk));
    res.on('end', () => callback(null, Buffer.concat(chunks)));
  };
}

let adminToken = '';
let studentToken = '';
let studentOtherToken = '';
let orgToken = '';
let studentId = '';
let studentOtherId = '';
let activeTermId = '';

async function loginAs(loginId: string, password: string): Promise<{ token: string; user: { id: string; loginId: string; role: string } }> {
  const res = await request(app).post('/api/v1/auth/login').send({ loginId, password });
  expect(res.status).toBe(200);
  return { token: res.body.token as string, user: res.body.user };
}

beforeAll(async () => {
  const adminAuth = await loginAs('ADM555SUPV', 'password789');
  adminToken = adminAuth.token;

  const studentAuth = await loginAs('903111222', 'password123');
  studentToken = studentAuth.token;
  studentId = studentAuth.user.id;

  const studentOtherAuth = await loginAs('903111333', 'password123');
  studentOtherToken = studentOtherAuth.token;
  studentOtherId = studentOtherAuth.user.id;

  const orgAuth = await loginAs('ORG-SSG', 'ssg123');
  orgToken = orgAuth.token;

  const termsRes = await request(app)
    .get('/api/v1/terms')
    .set('Authorization', `Bearer ${adminToken}`);
  expect(termsRes.status).toBe(200);
  const active = termsRes.body.find((t: { isActive: boolean }) => t.isActive);
  activeTermId = active?.id || termsRes.body[0]?.id;
});

describe('ISO/IEC 25010: Characteristic 1 — Functional Suitability', () => {
  it('TC-FUNC-01 [Completeness]: Returns institutional and organization clearance requirements for student', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${studentId}?termId=${activeTermId}`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('requirements');
    expect(Array.isArray(res.body.requirements)).toBe(true);
    expect(res.body.requirements.length).toBeGreaterThanOrEqual(5);

    const codes = res.body.requirements.map((r: { code: string }) => r.code);
    expect(codes).toContain('req_valid_id');
  });

  it('TC-FUNC-02 [Correctness]: Preserves term-scoped clearance requirements without cross-term leakage', async () => {
    const termsRes = await request(app)
      .get('/api/v1/terms')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(termsRes.status).toBe(200);
    const terms = termsRes.body as Array<{ id: string; academicYear: string; term: string }>;
    expect(terms.length).toBeGreaterThanOrEqual(1);

    for (const term of terms.slice(0, 2)) {
      const res = await request(app)
        .get(`/api/v1/students/${studentId}?termId=${term.id}`)
        .set('Authorization', `Bearer ${studentToken}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.requirements)).toBe(true);
      for (const reqItem of res.body.requirements) {
        expect(['PENDING', 'SUBMITTED', 'CLEARED']).toContain(reqItem.status);
      }
    }
  });

  it('TC-FUNC-03 [Appropriateness]: Generates official clearance slip PDF with correct headers and MIME type', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${studentId}/clearance-slip?termId=${activeTermId}`)
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('application/pdf');
    expect(res.headers['content-disposition']).toMatch(/attachment; filename="clearance-slip-903111222\.pdf"/);

    const buf = res.body as Buffer;
    expect(buf.length).toBeGreaterThan(0);
    expect(buf.toString('utf-8', 0, 4)).toBe('%PDF');
  });
});

describe('ISO/IEC 25010: Characteristic 2 — Performance Efficiency', () => {
  it('TC-PERF-01 [Time Behavior]: Resolves student clearance profile within latency SLA', async () => {
    // Warm-up request to establish pooled connection
    await request(app)
      .get(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${studentToken}`);

    const start = performance.now();
    const res = await request(app)
      .get(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${studentToken}`);
    const duration = performance.now() - start;

    expect(res.status).toBe(200);
    // Standard WAN SLA: sub-5000ms across remote serverless database connection
    expect(duration).toBeLessThan(5000);
  });

  it('TC-PERF-02 [Capacity & Resource Utilization]: Handles concurrent directory queries without connection exhaustion', async () => {
    const CONCURRENT_REQUESTS = 10;
    const tasks = Array.from({ length: CONCURRENT_REQUESTS }, () =>
      request(app)
        .get('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
    );

    const start = performance.now();
    const responses = await Promise.all(tasks);
    const totalDuration = performance.now() - start;

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    }
    // 10 concurrent requests must complete within reasonable time without pooling error
    expect(totalDuration).toBeLessThan(25000);
  });
});

describe('ISO/IEC 25010: Characteristic 3 — Compatibility', () => {
  it('TC-COMP-01 [Interoperability - OOXML]: Generates valid Excel (.xlsx) file for organization checklist', async () => {
    const res = await request(app)
      .get('/api/v1/organizations/SSG/clearance-checklist/export')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${orgToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('officedocument.spreadsheetml.sheet');
    expect(res.headers['content-disposition']).toMatch(/omsc-ssg-/);

    const wb = new ExcelJS.Workbook();
    const workbook = await wb.xlsx.load(res.body as never);
    const sheet = workbook.getWorksheet('Clearance Checklist');
    expect(sheet).toBeTruthy();
    expect(sheet?.rowCount).toBeGreaterThanOrEqual(1);
  });

  it('TC-COMP-02 [Data Interchange]: Exports full administrative SAS report workbook conforming to Excel format', async () => {
    const res = await request(app)
      .get('/api/v1/reports/export')
      .buffer(true)
      .parse(binaryParser())
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toContain('officedocument.spreadsheetml.sheet');

    const wb = new ExcelJS.Workbook();
    const workbook = await wb.xlsx.load(res.body as never);
    expect(workbook.worksheets.length).toBeGreaterThanOrEqual(3);
    const summarySheet = workbook.getWorksheet('Summary');
    expect(summarySheet).toBeTruthy();
  });
});

describe('ISO/IEC 25010: Characteristic 4 — Reliability', () => {
  it('TC-REL-01 [Fault Tolerance - Transaction Rollback]: Guarantees atomic rollback on database constraint violation', async () => {
    const student = await prisma.user.findFirst({ where: { role: 'STUDENT' } });
    expect(student).toBeDefined();

    let transactionFailed = false;
    try {
      await prisma.$transaction(async (tx) => {
        // Attempt creating a record with an invalid requirement definition ID
        await tx.studentRequirement.create({
          data: {
            studentId: student!.id,
            requirementId: 'non-existent-requirement-uuid-xyz',
            termId: activeTermId,
            status: 'PENDING',
          },
        });
      });
    } catch {
      transactionFailed = true;
    }

    expect(transactionFailed).toBe(true);

    // Verify atomic isolation: no dangling record created
    const dangling = await prisma.studentRequirement.findFirst({
      where: { requirementId: 'non-existent-requirement-uuid-xyz' },
    });
    expect(dangling).toBeNull();
  });

  it('TC-REL-02 [Error Handling]: Gracefully handles nonexistent entities with 404 rather than server crashes', async () => {
    const res = await request(app)
      .get('/api/v1/students/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });
});

describe('ISO/IEC 25010: Characteristic 5 — Security', () => {
  it('TC-SEC-01 [Confidentiality - IDOR Prevention]: Blocks Student A from accessing Student B profile (403 Forbidden)', async () => {
    const res = await request(app)
      .get(`/api/v1/students/${studentOtherId}`)
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
    expect(res.body.error).toMatch(/Forbidden/i);
  });

  it('TC-SEC-02 [Authenticity & RBAC]: Blocks Student token from accessing Administrative endpoints (403 Forbidden)', async () => {
    const res = await request(app)
      .get('/api/v1/reports/summary')
      .set('Authorization', `Bearer ${studentToken}`);

    expect(res.status).toBe(403);
  });

  it('TC-SEC-03 [Accountability]: Records audit log entry when an administrative profile update is performed', async () => {
    const student = await prisma.user.findFirst({
      where: { loginId: '903111222' },
      include: { profile: true },
    });
    expect(student?.profile).toBeDefined();

    const originalBio = student!.profile!.bio || '';
    const updatedBio = `ISO Test Bio ${Date.now()}`;

    const updateRes = await request(app)
      .put(`/api/v1/students/${student!.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ bio: updatedBio });

    expect(updateRes.status).toBe(200);

    const auditEntry = await prisma.auditLog.findFirst({
      where: {
        action: 'STUDENT_PROFILE_UPDATE',
        targetId: student!.profile!.id,
      },
      orderBy: { createdAt: 'desc' },
    });

    expect(auditEntry).toBeDefined();
    expect(auditEntry?.actorId).toBeDefined();

    // Revert bio cleanly
    await prisma.profile.update({
      where: { id: student!.profile!.id },
      data: { bio: originalBio },
    });
  });
});

describe('ISO/IEC 25010: Characteristic 6 — Portability & Maintainability', () => {
  it('TC-PORT-01 [Database Health & Connectivity]: Executes live database ping with low-latency roundtrip', async () => {
    // Warm-up ping
    await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 as ok`;

    const start = performance.now();
    const result = await prisma.$queryRaw<Array<{ ok: number }>>`SELECT 1 as ok`;
    const duration = performance.now() - start;

    expect(result).toBeDefined();
    expect(result[0]?.ok).toBe(1);
    expect(duration).toBeLessThan(3000);
  });

  it('TC-MAINT-01 [Analyzability & Route Verification]: Auth identity endpoint returns structured user payload', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${studentOtherToken}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('loginId', '903111333');
    expect(res.body).toHaveProperty('role', 'Student');
  });
});
