import http from 'k6/http';
import { check, sleep } from 'k6';

export const options = {
  vus: 3,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<3000'],
    http_req_failed: ['rate<0.1'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const EMAIL = __ENV.TEST_EMAIL || 'admin@egxdemo.com';
const PASSWORD = __ENV.TEST_PASSWORD || 'EGX@demo2026!';

export default function () {
  // Login
  const loginRes = http.post(
    `${BASE_URL}/api/v1/auth/login`,
    JSON.stringify({ email: EMAIL, password: PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } },
  );

  if (!check(loginRes, { 'login 200/201': (r) => [200, 201].includes(r.status) })) {
    return; // skip if login fails
  }

  const token = loginRes.json('accessToken');
  const headers = { Authorization: `Bearer ${token}` };

  // Authenticated endpoints
  const sec = http.get(`${BASE_URL}/api/v1/market/securities`, { headers });
  check(sec, { 'securities reachable': (r) => r.status < 500 });

  const ops = http.get(`${BASE_URL}/api/v1/operations/jobs/overview`, { headers });
  check(ops, { 'ops overview reachable': (r) => r.status < 500 });

  const news = http.get(`${BASE_URL}/api/v1/news`, { headers });
  check(news, { 'news reachable': (r) => r.status < 500 });

  sleep(2);
}
