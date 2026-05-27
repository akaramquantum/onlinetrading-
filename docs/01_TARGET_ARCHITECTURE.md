# 01 — Target Architecture

## High-Level Architecture

```text
External Sources
  ├─ EGX Official Pages
  ├─ Licensed Market Data Vendors
  ├─ Financial News Sources
  ├─ Macro Sources
  └─ Public Social Sources
        ↓
Connector Layer
  ├─ Market Data Connectors
  ├─ Disclosure Connectors
  ├─ News Connectors
  ├─ Macro Connectors
  └─ Social Connectors
        ↓
Queue + Raw Storage
  ├─ Redis/RabbitMQ
  ├─ Raw HTML/Text/PDF Store
  └─ Raw Database Tables
        ↓
Processing Layer
  ├─ Normalization
  ├─ Deduplication
  ├─ Symbol Matching
  ├─ Language Detection
  ├─ Data Quality Validation
  └─ Source Trust Scoring
        ↓
Analytics Layer
  ├─ Technical Indicators
  ├─ Volume/Liquidity Signals
  ├─ News Impact
  ├─ Disclosure Impact
  ├─ Social Sentiment
  └─ Macro Context
        ↓
AI Multi-Agent Orchestrator
        ↓
Decision Engine
  ├─ Confidence Score
  ├─ Risk Score
  ├─ Final Label
  ├─ Timeline Event
  └─ Alert Trigger
        ↓
SaaS Portal
  ├─ User Dashboard
  ├─ Stock Intelligence
  ├─ Watchlists
  ├─ Alerts
  ├─ AI Reports
  └─ Operations Center
```

## Main Applications

### 1. Web Frontend

Technology:

- Next.js App Router.
- TypeScript.
- Tailwind CSS.
- shadcn/ui.
- TradingView Lightweight Charts.
- Recharts/ECharts.
- WebSocket/SSE for live updates.
- React Query for server state.
- Zustand for local UI state.

### 2. Core Backend API

Technology:

- NestJS.
- PostgreSQL.
- Prisma or TypeORM.
- Redis.
- OpenAPI in non-production only.
- RBAC/ABAC permissions.
- Tenant guards.

Responsibilities:

- Auth.
- Tenants.
- Organizations.
- Users.
- Watchlists.
- Alerts.
- Stock data APIs.
- News APIs.
- Disclosure APIs.
- Audit APIs.
- Operations APIs.
- AI analysis APIs.

### 3. AI/Data Engine

Technology:

- Python FastAPI.
- Celery/Dramatiq workers.
- Pandas/Polars.
- TA libraries.
- LLM provider abstraction.
- Prompt versioning.
- Agent registry.

Responsibilities:

- Data collectors.
- Scrapers.
- News processing.
- Sentiment.
- Indicators.
- AI agents.
- Orchestration.
- Backtesting.

### 4. Storage

Use:

- PostgreSQL for transactional and normalized data.
- TimescaleDB for price/time-series data.
- Redis for queue/cache/locks.
- OpenSearch for full-text news/disclosure search.
- pgvector for embeddings.
- MinIO/S3 for raw PDFs, HTML snapshots, and evidence artifacts.
- Loki for logs.
- Prometheus for metrics.

## Service Boundaries

### Backend Services

- Auth Service.
- Tenant Service.
- Market Service.
- News Service.
- Disclosure Service.
- Social Intelligence Service.
- AI Analysis Service.
- Alerts Service.
- Watchlist Service.
- Audit Service.
- Operations Service.
- Billing Service.

### Worker Services

- Market Collectors.
- News Collectors.
- Disclosure Collectors.
- Social Collectors.
- Macro Collectors.
- Normalizers.
- Symbol Matchers.
- Indicator Calculators.
- AI Agents.
- Alert Evaluators.
- Data Quality Checkers.
- Source Health Checkers.

## Communication

Use:

- HTTP REST for user-facing APIs.
- Internal REST or message queue for AI jobs.
- Redis streams or RabbitMQ for async tasks.
- WebSocket/SSE for live UI events.
- OpenTelemetry for tracing.

## Tenant Isolation Pattern

Global shared data:

- Securities.
- Price history.
- EGX disclosures.
- Public news.
- Public social aggregates.
- AI market-wide scores.

Tenant-specific data:

- Users.
- Watchlists.
- Alert rules.
- Alert delivery logs.
- Saved reports.
- User preferences.
- Portfolio tracking.
- Organization settings.
- Subscription details.

Use tenant-aware guards and database constraints.

## Source Adapter Pattern

Every source must implement a common provider contract.

```text
ProviderContract
  - name
  - type
  - fetch()
  - parse()
  - normalize()
  - validate()
  - healthCheck()
  - lastSuccessfulRun()
```

No feature should depend on one specific source implementation.

## AI Output Contract

Every AI output must include:

- `analysis_id`
- `symbol`
- `agent_name`
- `input_snapshot_ids`
- `output_json`
- `confidence_score`
- `risk_score`
- `model_name`
- `model_version`
- `prompt_version`
- `started_at`
- `completed_at`
- `status`
- `errors`

## Final Decision Labels

Allowed labels:

- Strong Watch.
- Watch.
- Wait for Confirmation.
- Neutral.
- High Risk.
- Avoid for Now.
- Positive Momentum.
- Negative Pressure.
- Rumor Risk.
- Data Insufficient.

## No Trading Execution

This architecture intentionally excludes trading execution.

The platform can show:

- Decision-support insights.
- Alerts.
- Risk notes.
- Watchlist analysis.
- Scenario analysis.

The platform must not:

- Place buy/sell orders.
- Connect to broker execution APIs.
- Auto-trade.
- Use screen automation.
