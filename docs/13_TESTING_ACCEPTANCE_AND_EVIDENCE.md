# 13 — Testing, Acceptance, and Evidence

## Goal

Ensure the system is tested across backend, frontend, AI, workers, data pipelines, SaaS isolation, monitoring, and security.

## Test Types

### 1. Smoke Test

Checks:

- Frontend opens.
- Backend health works.
- AI service health works.
- DB connected.
- Redis connected.
- Login works.
- Market dashboard loads.
- Operations dashboard loads.

### 2. API Test

Checks:

- Auth endpoints.
- Tenant endpoints.
- Market endpoints.
- News endpoints.
- Disclosure endpoints.
- AI endpoints.
- Alerts endpoints.
- Operations endpoints.

### 3. Worker Test

Checks:

- Job can enqueue.
- Worker picks job.
- Job status updates.
- Job success/failure saved.
- Retry works.
- Dead-letter works.

### 4. Data Pipeline Test

Checks:

- Source fetch.
- Raw storage.
- Normalization.
- Deduplication.
- Symbol matching.
- Timeline event creation.
- Data freshness update.

### 5. AI Agent Test

Checks:

- Agent output schema valid.
- Confidence score exists.
- Risk score exists.
- Prompt version saved.
- Model version saved.
- Final decision saved.
- Compliance guard applied.

### 6. Frontend UI Test

Checks:

- Dashboard pages render.
- Stock page renders.
- Operations center renders.
- Empty states.
- Error states.
- Loading states.
- RTL layout.
- Dark mode.

### 7. Integration Test

Checks full flow:

```text
source fetch
 → raw record
 → normalized record
 → symbol match
 → AI analysis
 → timeline event
 → alert
 → UI update
```

### 8. Multi-Tenant Security Test

Checks:

- Tenant A cannot see Tenant B users.
- Tenant A cannot see Tenant B watchlists.
- Tenant A cannot see Tenant B alerts.
- Tenant A cannot call admin APIs without permission.
- Global data is read-only where required.

### 9. Regression Test

Runs after every major change.

### 10. Production Readiness Test

Checks:

- Build.
- Migrations.
- Env validation.
- Backup.
- Restore.
- Monitoring.
- Error reporting.
- Rate limits.
- Security headers.
- Logs.
- CI.

## Acceptance Criteria

A feature is accepted only if:

- Functionality works.
- Automated tests pass.
- UI connected to real API.
- Tenant guard applied.
- Audit logs saved.
- Monitoring metrics exist.
- Documentation updated.
- Evidence artifacts generated.

## Required Evidence Files

For every milestone create:

```text
/evidence/YYYY-MM-DD/milestone-name/
  build-log.txt
  api-smoke-results.json
  worker-test-results.json
  frontend-test-results.json
  security-test-results.json
  screenshots/
  notes.md
```

## Test Commands Placeholder

Claude must create actual commands based on project stack.

Expected commands:

```text
pnpm install
pnpm build
pnpm lint
pnpm typecheck
pnpm test
pnpm test:e2e
docker compose up -d
```

## Anti-Fake Evidence Rule

Do not create fake passing test files.

If a test is not run, write:

```text
NOT RUN
Reason:
Blocking issue:
Next action:
```

## Manual QA Checklist

- Login as platform admin.
- Create tenant.
- Create org.
- Create user.
- View dashboard.
- View stock page.
- View jobs.
- View sources.
- View agents.
- Trigger safe analysis.
- Confirm audit record.
- Confirm timeline event.
- Confirm no cross-tenant leakage.

## Performance Targets

Initial targets:

- Dashboard API < 1.5s cached.
- Stock page < 2s cached.
- AI analysis async under configured SLA.
- Jobs dashboard updates live.
- Source health under 5s query.
- Queue dashboard under 1s.

## Load Testing

Test:

- 100 users.
- 500 users.
- 1000 alert rules.
- 10,000 news records.
- 1,000,000 price rows.
- Continuous workers during market session.
