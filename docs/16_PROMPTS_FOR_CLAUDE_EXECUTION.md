# 16 — Prompts for Claude/Cursor Execution

## Prompt 1 — Initialize Project

```text
Read CLAUDE.md and all architecture MD files.

Create the monorepo structure for the EGX AI Decision Intelligence Portal using:

- Next.js frontend
- NestJS backend
- Python FastAPI AI service
- PostgreSQL
- Redis
- OpenSearch
- MinIO
- Docker Compose

Do not implement fake UI data as final behavior.
Create health endpoints.
Create environment templates.
Create project_progress.md and update it with evidence.
```

## Prompt 2 — Implement SaaS Tenant Foundation

```text
Read CLAUDE.md and 02_SAAS_MULTI_TENANT_ARCHITECTURE.md.

Implement tenants, organizations, users, roles, permissions, authentication, and tenant guards.

Every tenant-specific API must enforce tenant isolation.
Create migrations, backend endpoints, and basic frontend admin pages.
Add tests proving Tenant A cannot access Tenant B data.
Update project_progress.md with files changed and tests run.
```

## Prompt 3 — Implement Background Job Framework

```text
Read CLAUDE.md and 07_BACKGROUND_AUTOMATION_AND_LIVE_OPS.md.

Implement the background job framework with queues, job lifecycle statuses, worker heartbeats, job audit records, and operations APIs.

Create frontend Operations Center pages for jobs, queues, workers, and job detail logs.

No hidden cron jobs are allowed.
Every job must appear in the UI.
Update project_progress.md with evidence.
```

## Prompt 4 — Implement Market Data Connectors

```text
Read CLAUDE.md and 03_DATA_SOURCES_AND_CONNECTORS.md.

Implement source registry and market data connector abstraction.

Create initial EGX official collector structure and provider interface.
Implement securities sync, price storage, source health checks, and data freshness.

If real scraping is not completed, mark clearly as IMPLEMENTED_NOT_TESTED and do not fake market data as real.
Update project_progress.md.
```

## Prompt 5 — Implement News and Disclosure Automation

```text
Read CLAUDE.md and 04_AUTOMATED_NEWS_SCRAPING_ARCHITECTURE.md.

Implement source registry, news collector worker, raw article storage, parser, deduplication, symbol matching, and news timeline events.

Implement EGX disclosure collector structure.
Create UI pages for News Intelligence and Disclosure Intelligence.
Every collected item must show source, time, and status.
Update project_progress.md.
```

## Prompt 6 — Implement AI Multi-Agent Orchestrator

```text
Read CLAUDE.md and 06_AI_MULTI_AGENT_ORCHESTRATOR.md.

Implement the AI orchestrator, agent registry, prompt versions, model versions, agent output schema, final decision schema, and compliance guard.

Implement these agents first:
- Market Data Agent
- Technical Analysis Agent
- News Agent
- Disclosure Agent
- Risk Agent
- Compliance Agent
- Summary Agent

Every AI run must save full audit records.
Create AI run detail screen showing all agent outputs.
Update project_progress.md.
```

## Prompt 7 — Implement Stock Intelligence Page

```text
Read CLAUDE.md and 10_FRONTEND_PORTAL_REQUIREMENTS.md.

Implement Stock Intelligence page connected to real backend endpoints.

Include:
- chart
- price summary
- AI decision card
- confidence meter
- risk meter
- technical indicators
- news
- disclosures
- social placeholder only if not implemented
- timeline
- agent outputs drawer

Do not use fake data unless clearly marked as mock during development.
Update project_progress.md.
```

## Prompt 8 — Implement Alerts

```text
Read CLAUDE.md and 09_BACKEND_API_CONTRACTS.md.

Implement watchlists, alert rules, alert evaluator job, in-app alerts, and alert delivery logs.

Alerts must be generated automatically from background jobs.
Create Alerts Center UI.
Update project_progress.md.
```

## Prompt 9 — Implement Social Intelligence

```text
Read CLAUDE.md and 05_SOCIAL_INTELLIGENCE_ARCHITECTURE.md.

Implement legal public social source registry, collector abstraction, spam filtering, symbol matching, sentiment scores, hype score, rumor risk, pump risk, and social aggregates.

Do not scrape private content.
Do not bypass platform restrictions.
Show source legal notes.
Update project_progress.md.
```

## Prompt 10 — Implement Monitoring and Audit

```text
Read CLAUDE.md and 11_MONITORING_AUDIT_AND_OBSERVABILITY.md.

Implement logs, metrics, traces, audit records, source health, data freshness, AI audit, alert audit, and admin action audit.

Create monitoring dashboards in the portal.
Update project_progress.md.
```

## Prompt 11 — Run Full Test Suite

```text
Read 13_TESTING_ACCEPTANCE_AND_EVIDENCE.md.

Run smoke, API, frontend, worker, AI agent, multi-tenant, and security tests.

Create evidence files under /evidence/YYYY-MM-DD/full-suite/.
Do not fake passing tests.
If any test is not run, write NOT RUN with reason.
Update project_progress.md.
```
