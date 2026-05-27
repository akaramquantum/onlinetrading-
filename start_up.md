# EGX AI Decision Intelligence Portal — Start-Up Guide

## Data Coverage Note

The free Yahoo Finance feed covers about **72 of the 134** EGX symbols in this
project (all 30 EGX30 components and most of EGX70). For the remaining ~62
small-cap / Nilex listings, set up a free **Twelve Data** account:

1. Sign up at <https://twelvedata.com/> (free tier: 800 requests/day).
2. Add `TWELVE_DATA_API_KEY=your_key_here` to `d:\AIEGX\.env` and
   `d:\AIEGX\ai\.env`.
3. Run the supplementary backfill:
   ```powershell
   cd D:\AIEGX\ai
   .\.venv\Scripts\Activate.ps1
   python scripts\backfill_prices_twelvedata.py
   ```

The dashboard table shows an amber `N need extra feed` chip when symbols
under the current filter are missing live prices.

---



This document is the single reference for running the platform end-to-end on a
local development machine. Follow it top-to-bottom on a fresh checkout.

> Decision-support analysis only, not financial advice. All investments involve risk.

---

## 1. Project Layout

```
d:\AIEGX
├── backend/         NestJS API (port 3001)
│   ├── src/         15+ modules: auth, market, news, disclosures, indicators,
│   │                analysis, watchlists, alerts, social, backtesting, ops,
│   │                metrics, health
│   ├── prisma/      schema.prisma + migrations + seed.ts
│   └── .env         backend-local environment
│
├── frontend/        Next.js 15 App Router (port 3000)
│   ├── src/         dashboard screens, shared components, API client
│   └── .env.local   frontend environment (NEXT_PUBLIC_* exposed to browser)
│
├── ai/              FastAPI + Celery (port 8000)
│   ├── agents/      7 AI agents (market, technical, news, disclosure, social,
│   │                risk, compliance) + summary + orchestrator
│   ├── analytics/   technical_indicators.py, sentiment.py
│   ├── backtesting/ engine + 3 strategies (MA crossover, RSI, vol+disclosure)
│   ├── providers/   yahoo, EGX website, RSS news, public social
│   ├── workers/     Celery tasks (market, news, indicators, alerts, social,
│   │                backtesting, ai_agents, ops)
│   ├── routers/     health, jobs, analysis, ops, backtesting, metrics
│   └── .env         AI-service environment
│
├── packages/shared/ shared TypeScript enums + types
├── infra/           prometheus, nginx, kubernetes manifests, prod compose
├── docs/            requirements, architecture, runbook, security checklist
├── tests/load/      k6 load tests
├── .github/         CI workflows (ci, security, docker-build) + dependabot
│
├── .env             repo-root environment (source of truth, copied into each app)
├── .env.example     template with the full variable list
├── docker-compose.yml  dev compose: postgres, redis, opensearch, minio,
│                       backend, ai, worker, beat, frontend, prometheus, grafana
├── package.json     turborepo root (workspaces: backend, frontend, packages/*)
├── turbo.json
└── start_up.md      THIS FILE
```

---

## 2. Port Map

| Service        | Port  | URL                                  | Notes                                  |
|----------------|-------|--------------------------------------|----------------------------------------|
| Frontend       | 3000  | http://localhost:3000                | Next.js dev server                     |
| Backend API    | 3001  | http://localhost:3001/api/v1         | NestJS (versioned business routes)     |
| Backend health | 3001  | http://localhost:3001/api/health/live | Unversioned health endpoints          |
| Swagger docs   | 3001  | http://localhost:3001/api/docs       | Only when `NODE_ENV != production`     |
| Backend metrics| 3001  | http://localhost:3001/api/metrics    | Prometheus scrape                      |
| AI service     | 8000  | http://localhost:8000                | FastAPI                                |
| AI Swagger     | 8000  | http://localhost:8000/docs           |                                        |
| AI metrics     | 8000  | http://localhost:8000/metrics        | Prometheus scrape                      |
| PostgreSQL     | 5432  | localhost:5432                       | DB `egxportal`                         |
| Redis          | 6379  | localhost:6379                       | Cache + Celery broker                  |
| OpenSearch     | 9200  | http://localhost:9200                | Full-text search                       |
| MinIO API      | 9000  | http://localhost:9000                | S3-compatible object store             |
| MinIO Console  | 9001  | http://localhost:9001                | Web UI                                 |
| Prometheus     | 9090  | http://localhost:9090                |                                        |
| Grafana        | 3030  | http://localhost:3030                | admin / `Frimeten!!4rdSrai2026!`       |

---

## 3. Login Credentials

These are seeded by `npm run db:seed` (see step 5).

### SaaS Admin (tenant administrator)

| Field    | Value                  |
|----------|------------------------|
| URL      | http://localhost:3000/login |
| Email    | `admin@egxdemo.com`    |
| Password | `EGX@demo2026!`        |
| Role     | Admin (full access)    |

### Member (standard user)

| Field    | Value                  |
|----------|------------------------|
| URL      | http://localhost:3000/login |
| Email    | `member@egxdemo.com`   |
| Password | `Member@2026!`         |
| Role     | Member (read access to dashboards, watchlists, alerts) |

### Infrastructure passwords (development only)

| Service          | User           | Password                            |
|------------------|----------------|-------------------------------------|
| PostgreSQL       | `postgres`     | `Frimeten!!4rdSrai2026!`            |
| MinIO            | `egxminioadmin`| `Frimeten!!4rdSrai2026!`            |
| OpenSearch       | `admin`        | `admin`                             |
| Grafana          | `admin`        | `Frimeten!!4rdSrai2026!`            |

> All values above are populated by `.env`. Change them before production deployment.

---

## 4. Environment Files

| File                      | Purpose                                                       |
|---------------------------|---------------------------------------------------------------|
| `d:\AIEGX\.env`           | Repo-root, source of truth for docker-compose + CI            |
| `d:\AIEGX\.env.example`   | Template with the full variable list (committed to git)       |
| `d:\AIEGX\backend\.env`   | NestJS runtime — DB, JWT, SMTP, AI_SERVICE_URL                |
| `d:\AIEGX\frontend\.env.local` | Next.js — only `NEXT_PUBLIC_*` vars reach the browser     |
| `d:\AIEGX\ai\.env`        | FastAPI + Celery — DB, Redis, AI provider keys, SMTP          |

All app-local `.env` files are derived from `.env.example`. They contain the
real credentials needed for local development. To rotate any value:
1. Update `.env.example` (template)
2. Update `.env` (root)
3. Update the per-app `.env` files that reference that variable

Backend (NestJS) loads `.env` then falls back to `../.env`.
AI service (pydantic-settings) loads `.env` then falls back to `../.env`.
Next.js automatically loads `.env.local`.

---

## 5. First-Time Setup (run once)

### 5.1 Prerequisites
- Node.js 22+
- Python 3.11+
- Docker Desktop (for postgres/redis/opensearch/minio), OR install them natively
- PostgreSQL 17 if not using Docker

### 5.2 Install dependencies

```powershell
cd d:\AIEGX

# Node workspaces (root + backend + frontend + packages/shared)
npm install

# Python deps for AI service
cd ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
cd ..
```

### 5.3 Start infrastructure (postgres + redis + opensearch + minio)

Option A — Docker (recommended):
```powershell
docker compose up -d postgres redis opensearch minio
```

Option B — local install (Windows):
```powershell
# PostgreSQL 17 — install once from postgresql.org, then:
& "C:\Program Files\PostgreSQL\17\bin\psql.exe" -U postgres -c "CREATE DATABASE egxportal;"
# DB password must match POSTGRES_PASSWORD in .env

# Redis — install Memurai Developer (Redis-compatible, free for dev use):
# Run as Administrator (winget needs UAC):
#   winget install --id Memurai.MemuraiDeveloper --accept-package-agreements
# Memurai installs as a Windows service on port 6379.
# Without Redis you can still run backend + frontend + AI service API,
# but Celery worker/beat will not start.
```

### 5.4 Apply database migrations + seed demo data

```powershell
cd d:\AIEGX

# Generate Prisma client from schema.prisma
npm run db:generate

# Apply all migrations (creates 43 tables)
npm run db:migrate

# Seed: data sources, sectors, freshness categories, demo tenant, admin + member users
npm run db:seed
```

After seed completes you will see:
```
✓ Demo admin user seeded: admin@egxdemo.com / EGX@demo2026!
✓ Demo member user seeded: member@egxdemo.com / Member@2026!
```

---

## 6. Daily Development — Run All Services

Open **5 terminals** (one per long-running process). All commands run from `d:\AIEGX`.

### Terminal 1 — Infrastructure
```powershell
docker compose up -d postgres redis opensearch minio
```
Leave running. Or use local services instead.

### Terminal 2 — Backend API (NestJS)
```powershell
cd backend
npm run dev
```
Serves http://localhost:3001
Swagger: http://localhost:3001/api/docs

### Terminal 3 — AI Service (FastAPI)
```powershell
cd ai
.\.venv\Scripts\Activate.ps1
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
Serves http://localhost:8000
Docs: http://localhost:8000/docs

### Terminal 4 — Celery Worker (background jobs)

**Windows users MUST add `--pool=solo`** (or `--pool=gevent`). Celery's default
prefork pool requires `fork()` which does not exist on Windows; using it
produces an endless `WinError 5 / WinError 6 / The handle is invalid` crash
loop in billiard.

```powershell
cd ai
.\.venv\Scripts\Activate.ps1
celery -A workers.celery_app worker --loglevel=info --pool=solo -Q queue.market,queue.news,queue.ai,queue.social,queue.alerts,queue.ops
```

On Linux/macOS you can omit `--pool=solo` and use the default prefork pool.

For better throughput on Windows, install gevent and use the gevent pool:
```powershell
pip install gevent
celery -A workers.celery_app worker --loglevel=info --pool=gevent --concurrency=20 -Q queue.market,queue.news,queue.ai,queue.social,queue.alerts,queue.ops
```

### Terminal 5 — Celery Beat (scheduler)
```powershell
cd ai
.\.venv\Scripts\Activate.ps1
celery -A workers.celery_app beat --loglevel=info
```

Note: Celery Beat itself is single-process; no `--pool` flag is required.

### Terminal 6 — Frontend (Next.js)
```powershell
cd frontend
npm run dev
```
Open http://localhost:3000 and log in as either admin or member (credentials in §3).

---

## 7. One-Liner: Start Everything with Docker Compose

```powershell
cd d:\AIEGX
docker compose up -d
```

This starts all 11 services: postgres, redis, opensearch, minio, backend, ai,
worker, scheduler, frontend, prometheus, grafana.

To follow logs:
```powershell
docker compose logs -f backend ai frontend
```

To stop everything:
```powershell
docker compose down
```

To wipe data volumes (DESTRUCTIVE):
```powershell
docker compose down -v
```

---

## 8. Common Commands

### Database
```powershell
npm run db:migrate          # Apply migrations
npm run db:seed             # Reseed demo data
npm run db:studio           # Open Prisma Studio at http://localhost:5555
npm run db:generate         # Regenerate Prisma client after schema change
```

### Typecheck / Lint / Build
```powershell
npm run typecheck           # Both backend + frontend + shared
npm run build               # Production build of all workspaces
npm run lint                # All workspaces
```

### Trigger a manual AI analysis (no UI needed)
```powershell
$token = "PASTE_JWT_HERE"
$h = @{ Authorization = "Bearer $token" }
Invoke-RestMethod -Uri "http://localhost:3001/api/v1/analysis/COMI/trigger" -Method POST -Headers $h
```

### Trigger a Celery task ad-hoc
```powershell
cd ai
.\.venv\Scripts\Activate.ps1
python -c "from workers.tasks.market import sync_listed_securities; sync_listed_securities.delay()"
```

### Run load tests
```powershell
# Install k6 first: https://k6.io/docs/getting-started/installation/
k6 run tests/load/k6_smoke.js
k6 run tests/load/k6_auth_flow.js
```

---

## 9. Health Checks

| Endpoint                                       | Expected                                  |
|------------------------------------------------|-------------------------------------------|
| `GET http://localhost:3001/api/health/live`    | `{"status":"ok","service":"egx-api",...}` |
| `GET http://localhost:3001/api/health/ready`   | `{"status":"ok",...}`                     |
| `GET http://localhost:3001/api/health/db`      | `{"status":"ok","info":{"database":...}}` |
| `GET http://localhost:8000/health`             | `{"status":"ok","checks":[...]}` (degraded if Redis down) |
| `GET http://localhost:8000/health/live`        | `{"status":"ok"}`                         |
| `GET http://localhost:3000`                    | HTML home                                 |

---

## 10. Troubleshooting

| Symptom                                  | Fix                                                  |
|------------------------------------------|------------------------------------------------------|
| `P1010: User was denied access`          | Check `POSTGRES_PASSWORD` in `.env` matches your DB. |
| `prisma generate` fails                  | Set `DATABASE_URL` env var or check `.env` exists.   |
| Login returns 401                        | Re-run `npm run db:seed` to re-create demo users.    |
| Celery task stuck in `pending`           | Ensure worker terminal is running.                   |
| Bell badge shows nothing                 | Login token must be valid (15-min expiry).           |
| Social card empty on stock page          | Run `calculate_hype_scores` task; needs social_posts.|
| Frontend 404 on `/social`                | Restart `npm run dev` after sidebar changes.         |
| `EADDRINUSE :3001`                       | Another process on port 3001. `netstat -ano \| findstr 3001`. |

---

## 11. Production Deployment (summary)

For production, use:
- `infra/production/docker-compose.prod.yml` (with `.env.production`)
- OR `infra/k8s/*.yaml` manifests applied to a Kubernetes cluster
- Replace all `PLACEHOLDER` values in `.env.production.example` first
- See `docs/production-runbook.md` for the full procedure

---

## 12. AI Safety Reminder

The platform NEVER emits "Buy now", "Sell now", "Guaranteed profit" or any
similar wording. All AI/analysis output uses decision-support labels only
(Strong Watch, Watch, Wait for Confirmation, Positive Momentum, Negative
Pressure, High Risk, Avoid for Now, Rumor Risk, Needs Official Confirmation,
Data Insufficient).

Every analysis page displays the disclaimer:

> This is decision-support analysis only, not financial advice. All investments involve risk.
