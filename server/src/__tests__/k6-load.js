import http from 'k6/http';
import { check, sleep, group } from 'k6';

// ===========================================================================
// Grafana k6 Load & Performance Testing Suite — OMSCSync
// Standard: ISO/IEC 25010 Performance Efficiency (Time Behavior & Capacity)
// Target: Local server (http://localhost:5000) or remote production endpoint
// ===========================================================================

const BASE_URL = __ENV.BASE_URL || 'http://localhost:5000/api/v1';

export const options = {
  stages: [
    { duration: '5s', target: 5 },    // Warm-up ramp
    { duration: '15s', target: 15 },  // Sustained concurrency
    { duration: '5s', target: 0 },    // Cool-down ramp
  ],
  thresholds: {
    // 95% of successful requests complete within 6000ms (accounting for cloud database WAN)
    'http_req_duration{status:200}': ['p(95)<6000'],
    // At least 95% of checks pass
    checks: ['rate>0.95'],
    // 0% HTTP failure rate
    http_req_failed: ['rate<0.01'],
  },
};

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Global setup: authenticate once to obtain active JWT token
export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({
      loginId: '903111222',
      password: 'password123',
    }),
    {
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': BROWSER_UA,
        'Accept': 'application/json',
      },
    }
  );

  const body = JSON.parse(loginRes.body || '{}');
  return {
    token: body.token,
    studentId: body.user ? body.user.id : '903111222',
  };
}

export default function (data) {
  const authHeaders = {
    'Content-Type': 'application/json',
    'User-Agent': BROWSER_UA,
    'Accept': 'application/json',
    Authorization: `Bearer ${data.token}`,
  };

  group('Student Clearance Inspection', () => {
    // 1. Session verification
    const meRes = http.get(`${BASE_URL}/auth/me`, { headers: authHeaders });
    check(meRes, {
      'auth/me status is 200': (r) => r.status === 200,
      'user role is Student': (r) => {
        try {
          return JSON.parse(r.body).role === 'Student';
        } catch {
          return false;
        }
      },
    });

    // 2. Fetch student requirements & clearance progress
    const studentRes = http.get(`${BASE_URL}/students/${data.studentId}`, { headers: authHeaders });
    check(studentRes, {
      'student profile status is 200': (r) => r.status === 200,
      'has requirements list': (r) => {
        try {
          return Array.isArray(JSON.parse(r.body).requirements);
        } catch {
          return false;
        }
      },
    });
  });

  group('Academic Terms Directory', () => {
    // 3. Query active and historical semesters
    const termsRes = http.get(`${BASE_URL}/terms`, { headers: authHeaders });
    check(termsRes, {
      'terms query status is 200': (r) => r.status === 200,
      'returns list of terms': (r) => {
        try {
          return Array.isArray(JSON.parse(r.body));
        } catch {
          return false;
        }
      },
    });
  });

  // Simulated human pacing (1 second) between interactions
  sleep(1);
}
