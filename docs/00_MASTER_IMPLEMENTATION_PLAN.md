# 00 — Master Implementation Plan

## Objective

Build a fully automated SaaS multi-tenant EGX AI Decision Intelligence Portal.

The platform must operate continuously in the background and expose all activities through live monitoring screens.

## Core Deliverables

### Platform Foundation

- SaaS tenant management.
- Organization management.
- User authentication.
- Role-based access control.
- Subscription plans.
- Tenant settings.
- Audit logs.
- Notification preferences.

### Data Layer

- EGX market data collector.
- EGX listed securities sync.
- EGX disclosures collector.
- EGX financial statements collector.
- EGX reports collector.
- News collectors.
- Macro data collectors.
- Public social intelligence collectors.
- Data quality validation.
- Data freshness monitoring.

### AI Layer

- Multi-agent orchestrator.
- Market Data Agent.
- Technical Agent.
- News Agent.
- Disclosure Agent.
- Social Sentiment Agent.
- Macro Agent.
- Risk Agent.
- Contrarian Agent.
- Compliance Agent.
- Summary Agent.

### Decision Layer

- Final decision labels.
- Confidence scoring.
- Risk scoring.
- Source-backed reasoning.
- Timeline events.
- Alert triggers.
- Watchlist intelligence.
- Daily market summary.
- Per-stock intelligence summary.

### Operations Layer

- Background job dashboard.
- Agent run dashboard.
- Scraper dashboard.
- Queue dashboard.
- Failed job dashboard.
- Source health dashboard.
- AI cost dashboard.
- Logs and traces.

### Frontend

- SaaS landing/admin shell.
- Market dashboard.
- Stock intelligence page.
- AI hot stocks page.
- News intelligence page.
- Disclosure page.
- Social monitor page.
- Watchlist page.
- Alerts center.
- Operations center.
- Audit center.
- Settings.

## Milestones

## Milestone 1 — Repository and Foundation

Deliver:

- Monorepo structure.
- Docker Compose.
- Backend skeleton.
- Frontend skeleton.
- AI service skeleton.
- PostgreSQL, Redis, OpenSearch, MinIO.
- Environment templates.
- CI workflow.
- Base auth and tenant model.

Acceptance:

- `docker compose up` starts all services.
- Health endpoints work.
- Frontend opens.
- Backend Swagger or API docs open in dev only.
- Basic login works.
- Tenant isolation model exists.

## Milestone 2 — Market Data Automation

Deliver:

- Listed securities sync.
- Price collector abstraction.
- Market session model.
- Daily price storage.
- Intraday price storage if source allows.
- Data freshness dashboard.
- Source health checks.

Acceptance:

- System automatically pulls data by schedule.
- No upload required.
- Admin can see last run, next run, errors, row counts.
- Stock list screen works.
- Stock profile shows price history.

## Milestone 3 — News and Disclosure Automation

Deliver:

- Source registry.
- EGX disclosures collector.
- EGX news collector.
- Financial news collectors.
- Deduplication.
- Symbol matching.
- Raw and normalized article storage.
- News timeline.

Acceptance:

- News/disclosures are collected by workers.
- Duplicates are reduced.
- Articles link to symbols.
- Stock timeline shows disclosure/news events.
- Admin can inspect scraper runs.

## Milestone 4 — Technical Indicators

Deliver:

- MA20/50/200.
- RSI.
- MACD.
- ATR.
- Bollinger Bands.
- Volume spike detection.
- Support/resistance approximation.
- Trend classification.

Acceptance:

- Indicators are calculated after price updates.
- Stock page shows indicators.
- Technical events generate timeline records.

## Milestone 5 — AI Multi-Agent Orchestrator

Deliver:

- Agent registry.
- Prompt versioning.
- Model versioning.
- Orchestrator run lifecycle.
- Agent outputs table.
- Final decision engine.
- Compliance guard.

Acceptance:

- User can request analysis for a symbol.
- Scheduled analysis runs automatically.
- All agent outputs are saved.
- Final decision is explainable.
- Audit page shows full run.

## Milestone 6 — Alerts and Watchlists

Deliver:

- Watchlists.
- Alert rules.
- Alert evaluator job.
- In-app notifications.
- Email/push-ready architecture.
- Alert delivery logs.

Acceptance:

- User can create a watchlist.
- System automatically alerts on configured rules.
- Alert audit records are stored.

## Milestone 7 — Social Intelligence

Deliver:

- Public social source registry.
- Collector abstraction.
- Spam/bot filters.
- Symbol matching.
- Arabic sentiment.
- Hype score.
- Rumor risk score.

Acceptance:

- Social signals appear on stock page.
- Rumor risk is separated from official signals.
- High hype without disclosure is flagged safely.

## Milestone 8 — Operations Center

Deliver:

- Jobs center.
- Agents center.
- Sources center.
- Queue dashboard.
- Failed jobs dashboard.
- AI usage/cost dashboard.
- System metrics page.

Acceptance:

- Admin can see every background process.
- Admin can inspect failures.
- Admin can retry allowed jobs.
- No invisible automation.

## Milestone 9 — Backtesting and Historical Intelligence

Deliver:

- Backtesting service.
- Strategy definitions.
- Results storage.
- Win rate / drawdown / return metrics.
- Signal history.

Acceptance:

- User can run backtest on a symbol/strategy.
- System shows results and limitations.
- Backtest is not presented as guaranteed future performance.

## Milestone 10 — Production Hardening

Deliver:

- Security review.
- Load tests.
- Scraper resilience.
- Backup/restore.
- Monitoring alerts.
- CI gates.
- Documentation.

Acceptance:

- Smoke tests pass.
- Security tests pass.
- Backup/restore tested.
- Production readiness checklist completed.

## Implementation Order

1. Foundation.
2. Tenant/RBAC.
3. Market data automation.
4. News/disclosure automation.
5. Timeline.
6. Indicators.
7. AI orchestrator.
8. Alerts.
9. Operations center.
10. Social intelligence.
11. Backtesting.
12. Hardening.

## Definition of Done

A feature is done only when:

- Backend implemented.
- Frontend implemented if user-facing.
- Database migration added.
- Background job added if needed.
- Audit logging added.
- Tenant isolation checked.
- Tests added.
- Evidence produced.
- Work log updated.
