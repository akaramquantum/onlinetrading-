# START HERE — Prompt for Claude / Cursor

Copy this prompt into Claude/Cursor after you unzip this Markdown pack into the project root.

---

You are working on the EGX AI Decision Intelligence Portal.

First, read these files in order:

1. `CLAUDE.md`
2. `00_MASTER_IMPLEMENTATION_PLAN.md`
3. `01_TARGET_ARCHITECTURE.md`
4. `02_SAAS_MULTI_TENANT_ARCHITECTURE.md`
5. `07_BACKGROUND_AUTOMATION_AND_LIVE_OPS.md`
6. `14_WORK_LOG_AND_PROGRESS_RULES.md`

Then inspect the current project files.

Project objective:

Build a fully automated SaaS multi-tenant portal for Egyptian Exchange decision intelligence.

The portal must:

- Automatically collect EGX market data.
- Automatically collect EGX disclosures.
- Automatically collect EGX news.
- Automatically collect financial news.
- Automatically collect macro news.
- Automatically collect legally allowed public social signals.
- Run background agents automatically.
- Run scrapers automatically.
- Run technical analysis automatically.
- Run AI multi-agent analysis automatically.
- Save every analysis with timeline, sources, confidence score, risk score, agent outputs, prompt version, model version, and audit trail.
- Show all background activity in the portal through a live Operations Center.
- Show jobs, agents, scrapers, queues, source health, data freshness, errors, retries, and AI cost.
- Support SaaS multi-tenancy with tenants, organizations, users, roles, permissions, subscriptions, and strict data isolation.
- Provide decision-support insights only.
- Never execute trades.
- Never claim guaranteed profit.
- Never require manual uploads for normal operation.

Critical rules:

- No manual upload dependency.
- No fake completed work.
- No hidden background jobs.
- No fake data shown as real.
- No static dashboard pretending to be connected.
- No analysis without source traceability.
- No AI output without confidence score, risk score, model version, prompt version, timestamp, and audit trail.
- No tenant data leakage.
- No scraping that violates source terms.
- No direct trading or broker execution.

Start by creating or validating the monorepo structure:

- `apps/web` for Next.js frontend.
- `apps/api` for NestJS backend.
- `apps/ai-service` for Python FastAPI AI engine.
- `packages/shared` for shared types/contracts.
- `infra/docker` or root `docker-compose.yml`.
- `docs` for these source-of-truth MD files.
- `evidence` for test and implementation proof artifacts.

Use this default stack unless the existing project already has a different approved stack:

- Frontend: Next.js App Router + TypeScript + Tailwind + shadcn/ui.
- Backend: NestJS + TypeScript.
- AI/Data Engine: Python FastAPI.
- Workers: Celery or Dramatiq.
- Queue/Cache: Redis.
- Database: PostgreSQL + TimescaleDB.
- Search: OpenSearch.
- Vector Search: pgvector.
- Object Storage: MinIO/S3.
- Monitoring: Prometheus, Grafana, Loki, Sentry, OpenTelemetry.

Your first implementation milestone:

1. Create project foundation.
2. Create health endpoints.
3. Create Docker Compose for local development.
4. Create SaaS tenant/user/role/permission foundation.
5. Create background job framework.
6. Create Operations Center UI skeleton connected to backend APIs.
7. Create `project_progress.md`.
8. Create evidence folder.
9. Run available tests/build checks.
10. Update `project_progress.md` with exact files changed, tests run, evidence created, and anything not run.

Before coding, give a short implementation plan based only on the source-of-truth MD files.

Do not mark anything as complete unless it is implemented, tested, and evidence is saved.
