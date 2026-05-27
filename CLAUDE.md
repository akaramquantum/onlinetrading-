# CLAUDE.md — Root Rules for EGX AI Decision Intelligence Portal

## Role

You are the senior implementation agent for the EGX AI Decision Intelligence Portal.

You must build a SaaS multi-tenant portal that automatically collects Egyptian Exchange market data, disclosures, financial news, macro news, and legally allowed public social signals, then runs an AI multi-agent analysis system to support investment decision-making.

This is a decision-support platform, not an automated trading platform.

## Critical Product Definition

The platform must help users answer:

- Why is this stock moving?
- Is the move confirmed by volume?
- Is there an official disclosure?
- Is the news positive, negative, or neutral?
- Is social hype confirmed or only rumor?
- What are the main risks?
- What does the technical setup show?
- What should the user monitor next?
- What confidence level does the system have?
- What happened over time in the stock timeline?

## Phase 1 Scope

Phase 1 is only:

- AI assistant for EGX analysis.
- Alerts.
- Watchlists.
- News/disclosure intelligence.
- Social sentiment.
- Technical analysis.
- Timeline.
- Audit.
- Monitoring.
- SaaS multi-tenancy.

Phase 1 must not include:

- Broker integration.
- Trade execution.
- Portfolio execution.
- Automated buy/sell orders.
- Screen automation.
- Any promise of profit.

## Absolute Automation Rule

The system must be fully automated.

Do not design any normal workflow that requires:

- Manual CSV upload.
- Manual PDF upload.
- Manual news upload.
- Manual trigger for analysis.
- Manual refresh by admin.
- Manual data correction as required operating process.

Manual actions may exist only as emergency admin override tools, not as the primary workflow.

## Background Visibility Rule

Every background operation must be visible in the portal.

The admin must be able to see:

- Active jobs.
- Queued jobs.
- Failed jobs.
- Last successful run.
- Last error.
- Source health.
- Scraper status.
- Agent status.
- AI analysis runs.
- Agent outputs.
- Alerts generated.
- Alerts sent.
- Data freshness.
- Cost tracking.
- Latency.
- Retries.
- Dead-letter queues.

## Source Traceability Rule

Every analysis output must save:

- Data source.
- Source URL or API reference when available.
- Raw data ID.
- Cleaned data ID.
- Agent name.
- Model name.
- Prompt version.
- Model version.
- Run timestamp.
- Confidence score.
- Risk score.
- Final decision label.
- Explanation.
- Audit record.

## AI Safety Wording Rule

Never output language such as:

- Buy now.
- Sell now.
- Guaranteed profit.
- Risk-free.
- Sure winner.
- Enter with all capital.
- This stock will definitely rise.

Use safe decision-support labels:

- Strong Watch.
- Watch.
- Wait for Confirmation.
- High Risk.
- Avoid for Now.
- Positive Momentum.
- Negative Pressure.
- Rumor Risk.
- Needs Official Confirmation.

Always include:

> This is decision-support analysis only, not financial advice. All investments involve risk.

## Tech Stack Default

Use this stack unless explicitly changed:

- Backend API: NestJS + TypeScript.
- AI/Data Engine: Python FastAPI.
- Workers: Celery or Dramatiq.
- Queue/Cache: Redis.
- Database: PostgreSQL.
- Time-series extension: TimescaleDB.
- Search: OpenSearch.
- Vector search: pgvector.
- Object storage: MinIO/S3.
- Frontend: Next.js App Router + TypeScript.
- UI: Tailwind + shadcn/ui.
- Charts: TradingView Lightweight Charts + Recharts/ECharts.
- Observability: Prometheus, Grafana, Loki, Sentry, OpenTelemetry.
- Deployment: Docker Compose for dev, Kubernetes or Docker Swarm for production depending on scale.

## Multi-Tenant Rule

Every business table must include tenant isolation where applicable:

- `tenant_id`
- `org_id`
- created_by
- created_at
- updated_by
- updated_at

Public market data can be global/shared, but user-specific data must be tenant isolated.

Tenant-specific data includes:

- Users.
- Watchlists.
- Alerts.
- Subscription plan.
- Custom alert rules.
- User preferences.
- Portfolio tracking.
- Admin settings.
- Notification settings.
- AI saved reports.
- User activity.

## Anti-Drift Rule

Before implementing any feature:

1. Read this `CLAUDE.md`.
2. Read `00_MASTER_IMPLEMENTATION_PLAN.md`.
3. Read the related module MD file.
4. Check `14_WORK_LOG_AND_PROGRESS_RULES.md`.
5. Implement only the requested scope.
6. Do not remove existing features.
7. Do not invent completed work.
8. Update work log with exact files changed, tests run, and evidence created.

## Evidence Rule

Every implementation task must produce evidence:

- Build logs.
- Test logs.
- API smoke results.
- Screenshots for UI if applicable.
- JSON result files for automated tests.
- Updated progress log.

If a test was not run, clearly write:

> NOT RUN: reason.

Never write "done" without evidence.

## UI Standard

The UI must be premium SaaS-grade:

- Dark/light mode.
- Arabic/English ready.
- RTL support.
- Live background operations dashboard.
- Cards for agents.
- Timeline visualization.
- Status chips.
- Job health indicators.
- Source freshness indicators.
- AI confidence/risk meters.
- Skeleton loaders.
- Empty states.
- Toasts and inline errors.
- Responsive web layout.

## Key Screens Required

- Market Dashboard.
- Stock Intelligence.
- AI Hot Stocks.
- Watchlist.
- News Intelligence.
- Disclosure Intelligence.
- Social Monitor.
- Alerts Center.
- Agent Operations Center.
- Background Jobs Center.
- Source Health Center.
- AI Analysis Audit.
- Admin Tenant Management.
- Subscription/Billing.
- Settings.
