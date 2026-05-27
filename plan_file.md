# EGX AI Decision Intelligence Portal — Master Plan

> Source of truth for milestone status, scope, and evidence.
> Updated after every completed task. Read before every implementation task.

---

## Overall Progress

| Milestone | Title | Status | Started | Completed |
|---|---|---|---|---|
| M1 | Repository and Foundation | ✅ IMPLEMENTED_NOT_TESTED | 2026-05-18 | 2026-05-18 |
| M2 | Market Data Automation | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M3 | News and Disclosure Automation | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M4 | Technical Indicators | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M5 | AI Multi-Agent Orchestrator | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M6 | Alerts and Watchlists | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M7 | Social Intelligence | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M8 | Operations Center (full) | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M9 | Backtesting and Historical | 🔄 IN_PROGRESS | 2026-05-18 | — |
| M10 | Production Hardening | 🔄 IN_PROGRESS | 2026-05-18 | — |

---

## Milestone 1 — Repository and Foundation ✅

**Status:** IMPLEMENTED_NOT_TESTED
**Acceptance:** `docker compose up` starts all services · Health endpoints respond · Frontend opens · Basic login works · Tenant isolation model exists

### Delivered
- Turborepo monorepo (`apps/api`, `apps/web`, `apps/ai-service`, `packages/shared`)
- Docker Compose: postgres/timescale, redis, opensearch, minio, api, ai-service, worker, scheduler, web, prometheus, grafana
- `packages/shared`: TypeScript enums (JobStatus×9, DecisionLabel×10, Permission×16) + all shared types
- `apps/api`: NestJS + Prisma schema (Tenant, Organization, User, Role, Permission, BackgroundJob, AuditLog, Watchlist, AlertRule, SavedReport, UsageEvent, RefreshToken)
- JWT auth: login/refresh/logout endpoints, JwtStrategy with permission loading, TenantGuard
- Health endpoints: `/health`, `/health/db`, `/health/live`, `/health/ready`
- Operations API: `GET /api/v1/operations/jobs/overview`, `/jobs`, `/jobs/:id/retry`, `/sources/health`
- `apps/ai-service`: FastAPI + Celery workers, 27 job types registered, 7 beat schedules, real health checks
- `apps/web`: Next.js 15 App Router, Carbon/glassmorphism style (matches CentralDash), sidebar (14 nav items), Operations Center polling live API, login page, market dashboard placeholder
- `.env.example` derived from reference credentials
- `project_progress.md`, `evidence/README.md`

### Files (key)
```
apps/api/prisma/schema.prisma
apps/api/src/main.ts
apps/api/src/app.module.ts
apps/api/src/auth/** (auth.module, service, controller, jwt.strategy, guards)
apps/api/src/health/health.controller.ts
apps/api/src/jobs/jobs.service.ts + jobs.controller.ts
apps/api/src/tenants/** + users/**
apps/ai-service/main.py + workers/celery_app.py + workers/job_registry.py
apps/web/src/app/globals.css (Carbon style)
apps/web/src/components/layout/** (sidebar, topbar, app-shell, providers)
apps/web/src/components/screens/operations-center.tsx
packages/shared/src/**
docker-compose.yml
```

### Tests
- NOT RUN: npm install not yet run
- NOT RUN: docker compose up not yet run
- NOT RUN: Prisma migrate not yet run

### Evidence
- `evidence/milestone-1/.gitkeep`

### Risks
- TimescaleDB extension must be created after postgres starts
- OpenSearch security disabled in dev — enable in production
- Celery beat needs persistent DB backend in production (currently Redis)

---

## Milestone 2 — Market Data Automation 🔄

**Status:** IN_PROGRESS
**Acceptance:** System automatically pulls data by schedule · No upload required · Admin can see last run, next run, errors, row counts · Stock list screen works · Stock profile shows price history

### Scope
- `data_sources` table (source registry)
- `sectors` table
- `securities` master table (symbol, ISIN, names AR/EN, sector, market, board)
- `market_sessions` table (EGX Sun-Thu 10:00–15:30 Cairo)
- `price_daily` TimescaleDB hypertable
- `price_intraday` TimescaleDB hypertable
- `index_prices` table (EGX30, EGX70, EGX100, EGXSmallCap)
- `technical_indicators` table (stub, populated in M4)
- Provider contract (Python abstract base class)
- Twelve Data adapter (primary price source — uses NEXT_TWELVE_DATA_API_KEY)
- EGX website scraper adapter (securities list fallback)
- Yahoo Finance adapter (secondary/free price source — symbol format XXXX.CA)
- `collect_market_prices_job` — real task, not stub
- `sync_listed_securities_job` — real task, not stub
- `collect_indices_job` — real task, not stub
- `source_health_check_job` — records to `source_health_checks` DB table
- NestJS market module: `GET /api/v1/market/securities`, `GET /api/v1/market/securities/:symbol`, `GET /api/v1/market/sessions`, `GET /api/v1/market/freshness`
- Frontend market dashboard: real securities table, price data, freshness indicators
- Data freshness panel in Operations Center

### Files to be created
```
apps/api/prisma/migrations/0001_market_data/ (new migration)
apps/api/src/market/market.module.ts
apps/api/src/market/market.service.ts
apps/api/src/market/market.controller.ts
apps/ai-service/providers/base_provider.py
apps/ai-service/providers/twelve_data_provider.py
apps/ai-service/providers/yahoo_finance_provider.py
apps/ai-service/providers/egx_website_provider.py
apps/ai-service/providers/__init__.py
apps/ai-service/workers/tasks/market.py (real implementations replacing stubs)
apps/web/src/components/screens/market-dashboard.tsx (real data)
apps/web/src/app/(dashboard)/market/[symbol]/page.tsx (stock detail)
evidence/milestone-2/
```

### Tests required
- `GET /api/v1/market/securities` returns list
- `GET /api/health/live` returns ok
- Celery task `sync_listed_securities` runs without error
- Data freshness endpoint returns categories
- Securities table has rows after sync

---

## Milestone 3 — News and Disclosure Automation ⏳

**Status:** NOT_STARTED
**Acceptance:** News/disclosures collected by workers · Duplicates reduced · Articles link to symbols · Stock timeline shows disclosure/news events · Admin can inspect scraper runs

### Scope
- `news_sources` source registry records
- `news_articles_raw` + `news_articles` tables
- `news_article_symbols` linking table
- `company_disclosures_raw` + `company_disclosures` tables
- `disclosure_symbol_links` table
- EGX disclosures collector (PDF download, text extraction)
- RSS/HTML news collectors (Al Borsa, Mubasher, Amwal Al Ghad, EGX news)
- Deduplication by content hash
- Symbol matching (Arabic + English company name → symbol)
- OpenSearch indexing for full-text search
- News Intelligence UI page
- Disclosure Intelligence UI page
- Stock timeline with news/disclosure events

### Files to be created
```
apps/ai-service/providers/news/egx_news_provider.py
apps/ai-service/providers/news/rss_provider.py
apps/ai-service/workers/tasks/news.py (real)
apps/ai-service/workers/tasks/disclosures.py
apps/api/src/news/news.module.ts + service + controller
apps/api/src/disclosures/disclosures.module.ts + service + controller
apps/web/src/components/screens/news-intelligence.tsx
apps/web/src/components/screens/disclosure-intelligence.tsx
apps/web/src/app/(dashboard)/news/page.tsx
apps/web/src/app/(dashboard)/disclosures/page.tsx
```

---

## Milestone 4 — Technical Indicators 🔄

**Status:** IN_PROGRESS
**Acceptance:** Indicators calculated after price updates · Stock page shows indicators · Technical events generate timeline records

### Scope
- MA20, MA50, MA200
- RSI (14)
- MACD (12,26,9)
- ATR (14)
- Bollinger Bands (20,2)
- Volume spike detection
- Support/resistance approximation
- Trend classification (uptrend/downtrend/sideways)
- `calculate_indicators_job` — real implementation
- `technical_indicators` table populated
- Stock detail page shows TradingView Lightweight Charts
- Timeline events for technical breakouts

### Files to be created
```
apps/ai-service/analytics/technical_indicators.py
apps/ai-service/workers/tasks/indicators.py
apps/web/src/components/charts/price-chart.tsx (TradingView)
apps/web/src/components/charts/indicator-panel.tsx
apps/web/src/app/(dashboard)/stocks/[symbol]/page.tsx
```

---

## Milestone 5 — AI Multi-Agent Orchestrator 🔄

**Status:** IN_PROGRESS
**Acceptance:** User can request analysis for a symbol · Scheduled analysis runs automatically · All agent outputs saved · Final decision explainable · Audit page shows full run

### Agents
| Agent | Input | Output |
|---|---|---|
| Market Data Agent | price, volume, session | price signal, volume signal |
| Technical Agent | indicators | TA signal, trend |
| News Agent | news articles | sentiment, impact |
| Disclosure Agent | disclosures | disclosure signal |
| Social Agent | social metrics | hype score, rumor risk |
| Macro Agent | macro data | macro context |
| Risk Agent | all signals | risk score |
| Contrarian Agent | all signals | contrarian view |
| Compliance Agent | final output | safe/unsafe flag |
| Summary Agent | all agent outputs | final decision, label, explanation |

### AI Output Contract
Every output must include: `analysis_id, symbol, agent_name, input_snapshot_ids, output_json, confidence_score, risk_score, model_name, model_version, prompt_version, started_at, completed_at, status, errors`

### Files to be created
```
apps/ai-service/agents/base_agent.py
apps/ai-service/agents/market_data_agent.py
apps/ai-service/agents/technical_agent.py
apps/ai-service/agents/news_agent.py
apps/ai-service/agents/disclosure_agent.py
apps/ai-service/agents/social_agent.py
apps/ai-service/agents/risk_agent.py
apps/ai-service/agents/compliance_agent.py
apps/ai-service/agents/summary_agent.py
apps/ai-service/orchestrator/orchestrator.py
apps/ai-service/prompts/versions/ (versioned prompt files)
apps/api/src/analysis/analysis.module.ts + service + controller
apps/web/src/components/screens/stock-intelligence.tsx
apps/web/src/app/(dashboard)/stocks/[symbol]/analysis/page.tsx
apps/web/src/app/(dashboard)/audit/page.tsx
```

---

## Milestone 6 — Alerts and Watchlists 🔄

**Status:** IN_PROGRESS
**Acceptance:** User can create watchlist · System automatically alerts on configured rules · Alert audit records stored

### Scope
- Watchlist CRUD (already has table, needs full API + UI)
- Alert rule types: price threshold, volume spike, disclosure detected, AI signal change, technical breakout
- Alert evaluator job (real implementation)
- In-app notifications via SSE/WebSocket
- Email delivery via SMTP
- `alert_delivery_logs` table
- Alerts Center UI

### Files to be created
```
apps/api/src/watchlists/watchlists.module.ts + service + controller
apps/api/src/alerts/alerts.module.ts + service + controller
apps/ai-service/workers/tasks/alerts.py (real)
apps/web/src/components/screens/watchlist.tsx
apps/web/src/components/screens/alerts-center.tsx
apps/web/src/app/(dashboard)/watchlist/page.tsx
apps/web/src/app/(dashboard)/alerts/page.tsx
```

---

## Milestone 7 — Social Intelligence 🔄

**Status:** IN_PROGRESS
**Acceptance:** Social signals appear on stock page · Rumor risk separated from official signals · High hype without disclosure flagged safely

### Scope
- Public social source registry (legal sources only: public RSS, public pages, public forums)
- Arabic + English text processing
- Symbol matching in Arabic
- Hype score algorithm
- Rumor risk score (hype high + no disclosure = rumor risk)
- Spam/bot filter
- Social Monitor UI page
- Social signal on stock intelligence page

### Files to be created
```
apps/ai-service/providers/social/public_social_provider.py
apps/ai-service/analytics/sentiment.py (Arabic + English)
apps/ai-service/workers/tasks/social.py (real)
apps/api/src/social/social.module.ts + service + controller
apps/web/src/components/screens/social-monitor.tsx
apps/web/src/app/(dashboard)/social/page.tsx
```

---

## Milestone 8 — Operations Center (full) 🔄

**Status:** IN_PROGRESS
**Acceptance:** Admin sees every background process · Can inspect failures · Can retry allowed jobs · No invisible automation

### Scope
- Complete background jobs dashboard (sparklines, worker cards)
- Scraper monitor with HTML change detection
- Agent operations center (11 agent cards)
- Queue dashboard (Redis queue depth, processing rate)
- Data freshness dashboard (all categories with SLA)
- AI cost dashboard (per-tenant, per-model)
- System metrics page (Prometheus/Grafana integration)
- Real-time SSE/WebSocket updates for all panels
- Admin action audit (`admin_action_audit` table)

### Files to be created
```
apps/api/src/operations/operations.module.ts + service + controller (full)
apps/api/src/operations/gateway/ops.gateway.ts (WebSocket)
apps/web/src/components/screens/operations-center.tsx (full with sparklines)
apps/web/src/components/screens/jobs-center.tsx
apps/web/src/components/screens/scraper-monitor.tsx
apps/web/src/components/screens/agent-ops-center.tsx
apps/web/src/components/screens/source-health-center.tsx
apps/web/src/app/(dashboard)/jobs/page.tsx
```

---

## Milestone 9 — Backtesting and Historical Intelligence 🔄

**Status:** IN_PROGRESS
**Acceptance:** User can run backtest on a symbol/strategy · System shows results and limitations · Not presented as guaranteed future performance

### Scope
- Backtesting service (Python)
- Strategy definitions (MA crossover, RSI thresholds, volume spike + disclosure)
- Win rate / drawdown / return metrics
- Signal history table
- Backtest results UI with disclaimer

### Files to be created
```
apps/ai-service/backtesting/engine.py
apps/ai-service/backtesting/strategies/
apps/api/src/backtesting/backtesting.module.ts + service + controller
apps/web/src/app/(dashboard)/backtesting/page.tsx
```

---

## Milestone 10 — Production Hardening 🔄

**Status:** IN_PROGRESS
**Acceptance:** Smoke tests pass · Security tests pass · Backup/restore tested · Production readiness checklist completed

### Scope
- Security review (auth, tenant isolation, rate limits, input validation)
- Load tests (k6 or Locust)
- Scraper resilience (retry logic, proxy rotation if needed)
- Backup/restore procedure
- Monitoring alerts (Prometheus alerting rules)
- CI pipeline (GitHub Actions: lint, typecheck, test, build, secret scan)
- Production Docker Compose / Kubernetes manifests
- HTTPS / reverse proxy config

### Files to be created
```
.github/workflows/ci.yml
.github/workflows/security.yml
infra/k8s/ or infra/production/docker-compose.prod.yml
infra/nginx/nginx.conf
tests/load/k6_smoke.js
docs/production-runbook.md
```

---

## AI Safety Rule (always enforced)

Never output: "Buy now", "Sell now", "Guaranteed profit", "Risk-free", "Sure winner"

Always use: Strong Watch · Watch · Wait for Confirmation · High Risk · Avoid for Now · Positive Momentum · Negative Pressure · Rumor Risk · Needs Official Confirmation

> This is decision-support analysis only, not financial advice. All investments involve risk.

---

## Definition of Done

A feature is done only when:
- [ ] Backend implemented
- [ ] Frontend implemented (if user-facing)
- [ ] Database migration added
- [ ] Background job added (if needed)
- [ ] Audit logging added
- [ ] Tenant isolation checked
- [ ] Tests added
- [ ] Evidence produced
- [ ] Work log updated in `project_progress.md`
