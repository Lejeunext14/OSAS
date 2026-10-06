import { describe, it, expect, beforeAll } from 'vitest';
import request from 'supertest';
import { app } from '../app.js';

describe('Load & Performance Benchmark Testing', () => {
  let adminToken = '';
  let studentToken = '';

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
  });

  it('LOAD-01: Sustains 15 concurrent student directory lookups with zero 5xx server errors', async () => {
    const CONCURRENCY = 15;
    const startTime = performance.now();

    const tasks = Array.from({ length: CONCURRENCY }, () =>
      request(app)
        .get('/api/v1/students')
        .set('Authorization', `Bearer ${adminToken}`)
    );

    const responses = await Promise.all(tasks);
    const duration = performance.now() - startTime;

    for (const res of responses) {
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    }

    const rps = (CONCURRENCY / (duration / 1000)).toFixed(2);
    console.log(`[LOAD-01] Executed ${CONCURRENCY} concurrent directory requests in ${duration.toFixed(0)}ms (${rps} req/sec)`);
    expect(duration).toBeLessThan(15000);
  });

  it('LOAD-02: Handles parallel mixed read workload (auth verification + term status + student profile)', async () => {
    const WORKLOAD_COUNT = 18;
    const latencies: number[] = [];

    const sendTimed = async (reqPromise: Promise<{ status: number }>) => {
      const t0 = performance.now();
      const res = await reqPromise;
      latencies.push(performance.now() - t0);
      return res;
    };

    const tasks: Promise<{ status: number }>[] = [];
    for (let i = 0; i < WORKLOAD_COUNT; i++) {
      if (i % 3 === 0) {
        tasks.push(
          sendTimed(
            request(app)
              .get('/api/v1/auth/me')
              .set('Authorization', `Bearer ${studentToken}`)
          )
        );
      } else if (i % 3 === 1) {
        tasks.push(
          sendTimed(
            request(app)
              .get('/api/v1/terms')
              .set('Authorization', `Bearer ${adminToken}`)
          )
        );
      } else {
        tasks.push(
          sendTimed(
            request(app)
              .get('/api/v1/students/903111222')
              .set('Authorization', `Bearer ${studentToken}`)
          )
        );
      }
    }

    const responses = await Promise.all(tasks);
    for (const res of responses) {
      expect(res.status).toBe(200);
    }

    latencies.sort((a, b) => a - b);
    const p50 = latencies[Math.floor(latencies.length * 0.5)];
    const p95 = latencies[Math.floor(latencies.length * 0.95)];

    console.log(`[LOAD-02] Mixed Workload Latencies — p50: ${p50.toFixed(0)}ms, p95: ${p95.toFixed(0)}ms`);
    expect(p95).toBeLessThan(10000);
  });

  it('LOAD-03: Sequential rapid burst requests reuse pooled connections cleanly', async () => {
    const BURST_COUNT = 10;
    const start = performance.now();

    for (let i = 0; i < BURST_COUNT; i++) {
      const res = await request(app)
        .get('/api/v1/terms')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
    }

    const elapsed = performance.now() - start;
    const avg = elapsed / BURST_COUNT;
    console.log(`[LOAD-03] Sequential burst of ${BURST_COUNT} requests completed in ${elapsed.toFixed(0)}ms (avg: ${avg.toFixed(0)}ms/req)`);
    expect(avg).toBeLessThan(2000);
  });
});
