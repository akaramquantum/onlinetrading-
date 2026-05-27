# Load Tests

Smoke and authenticated-flow load tests for the EGX AI Decision Intelligence Portal,
powered by [k6](https://k6.io/).

These tests are intentionally gentle — they verify that endpoints respond within
acceptable latency and error budgets. They are NOT intended to stress-test the
platform.

## Prerequisites

- Install k6: <https://k6.io/docs/getting-started/installation/>
- API + AI service running locally, or set `BASE_URL` / `AI_URL` env vars
  pointing at a staging environment.

## Run the smoke test

```bash
k6 run tests/load/k6_smoke.js
```

Against a remote environment:

```bash
BASE_URL=https://staging.example.com AI_URL=https://ai.staging.example.com \
  k6 run tests/load/k6_smoke.js
```

The smoke test ramps to 5 virtual users over 30s, holds for 1 minute, then ramps
down. Total runtime is about 2 minutes.

## Run the authenticated flow

```bash
TEST_EMAIL=admin@egxdemo.com TEST_PASSWORD='EGX@demo2026!' \
  k6 run tests/load/k6_auth_flow.js
```

The auth flow logs in, then hits a few read-only authenticated endpoints
(`/market/securities`, `/operations/jobs/overview`, `/news`) for 30 seconds with
3 virtual users.

## Thresholds

| Test         | 95th pct latency | Error rate |
|--------------|------------------|-----------|
| Smoke        | < 2 s            | < 5%      |
| Auth flow    | < 3 s            | < 10%     |

If thresholds are breached, k6 exits non-zero and CI fails.

## CI integration

A manual workflow (`workflow_dispatch`) under `.github/workflows/load-test.yml`
can be used to run these against staging on demand. See that file for details.

## Notes

- Do NOT run load tests against production without coordination with operations.
- These tests use the public demo credentials by default. Override via env vars
  for any other environment.
- For deeper performance investigations, extend with custom scenarios and
  per-endpoint thresholds; the smoke tests here are a gate, not a benchmark.
