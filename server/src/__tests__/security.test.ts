import { describe, it, expect, afterAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';
import { prisma } from '../lib/prisma.js';

// ---------------------------------------------------------------------------
// CSP violation collector — unauthenticated by design, browsers must be able
// to post reports from any page without a session.
// ---------------------------------------------------------------------------

afterAll(async () => {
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

  it('does not fail on an unexpected body (204)', async () => {
    const res = await request(app)
      .post('/api/v1/security/csp-report')
      .set('Content-Type', 'application/json')
      .send({ hello: 'world' });

    expect(res.status).toBe(204);
  });
});
