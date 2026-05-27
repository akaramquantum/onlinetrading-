import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

export const errorRate = new Rate('errors');

export const options = {
  stages: [
    { duration: '30s', target: 5 },   // ramp up to 5 VUs
    { duration: '1m', target: 5 },    // stay at 5 VUs
    { duration: '30s', target: 0 },   // ramp down
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],   // 95% under 2s
    http_req_failed: ['rate<0.05'],      // <5% errors
    errors: ['rate<0.05'],
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:3001';
const AI_URL = __ENV.AI_URL || 'http://localhost:8000';

export default function () {
  // API health
  let res = http.get(`${BASE_URL}/api/v1/health/live`);
  check(res, {
    'api health 200': (r) => r.status === 200,
  }) || errorRate.add(1);

  // AI service health
  res = http.get(`${AI_URL}/health`);
  check(res, {
    'ai health 200': (r) => r.status === 200,
  }) || errorRate.add(1);

  // API DB readiness check
  res = http.get(`${BASE_URL}/api/v1/health/db`);
  check(res, {
    'api db check 200': (r) => r.status === 200,
  }) || errorRate.add(1);

  sleep(1);
}
