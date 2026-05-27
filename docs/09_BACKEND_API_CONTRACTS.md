# 09 — Backend API Contracts

## API Principles

- REST APIs for frontend.
- WebSocket/SSE for live operations.
- Tenant-aware guards.
- Permission guards.
- Consistent response envelope.
- Pagination for lists.
- Audit for sensitive actions.
- No endpoint should leak tenant data.

## Response Envelope

```json
{
  "success": true,
  "data": {},
  "meta": {
    "request_id": "uuid",
    "timestamp": "timestamp"
  },
  "error": null
}
```

## Auth APIs

```text
POST /api/auth/login
POST /api/auth/logout
POST /api/auth/refresh
GET  /api/auth/me
POST /api/auth/invite
POST /api/auth/accept-invite
```

## Tenant APIs

```text
GET    /api/tenants/current
GET    /api/admin/tenants
POST   /api/admin/tenants
PATCH  /api/admin/tenants/:id
GET    /api/admin/tenants/:id/usage
```

## Market APIs

```text
GET /api/market/securities
GET /api/market/securities/:symbol
GET /api/market/sectors
GET /api/market/indices
GET /api/market/prices/:symbol/daily
GET /api/market/prices/:symbol/intraday
GET /api/market/top-gainers
GET /api/market/top-losers
GET /api/market/most-active
GET /api/market/sector-performance
GET /api/market/session-status
```

## Stock Intelligence APIs

```text
GET  /api/stocks/:symbol/overview
GET  /api/stocks/:symbol/timeline
GET  /api/stocks/:symbol/technical
GET  /api/stocks/:symbol/news
GET  /api/stocks/:symbol/disclosures
GET  /api/stocks/:symbol/social
GET  /api/stocks/:symbol/ai-latest
POST /api/stocks/:symbol/analyze
```

## News APIs

```text
GET /api/news
GET /api/news/:id
GET /api/news/by-symbol/:symbol
GET /api/news/clusters
GET /api/news/clusters/:id
GET /api/news/high-impact
```

## Disclosure APIs

```text
GET /api/disclosures
GET /api/disclosures/:id
GET /api/disclosures/by-symbol/:symbol
GET /api/disclosures/latest
GET /api/disclosures/high-impact
```

## Social Intelligence APIs

```text
GET /api/social/trending
GET /api/social/by-symbol/:symbol
GET /api/social/by-symbol/:symbol/metrics
GET /api/social/by-symbol/:symbol/keywords
GET /api/social/rumor-risk
```

## AI APIs

```text
POST /api/ai/analyze-symbol/:symbol
GET  /api/ai/latest/:symbol
GET  /api/ai/hot-stocks
GET  /api/ai/runs
GET  /api/ai/runs/:id
GET  /api/ai/runs/:id/agents
GET  /api/ai/runs/:id/timeline
GET  /api/ai/daily-summary
```

## Watchlist APIs

```text
GET    /api/watchlists
POST   /api/watchlists
GET    /api/watchlists/:id
PATCH  /api/watchlists/:id
DELETE /api/watchlists/:id
POST   /api/watchlists/:id/symbols
DELETE /api/watchlists/:id/symbols/:symbol
GET    /api/watchlists/:id/intelligence
```

## Alerts APIs

```text
GET    /api/alerts
GET    /api/alerts/:id
PATCH  /api/alerts/:id/read
GET    /api/alert-rules
POST   /api/alert-rules
PATCH  /api/alert-rules/:id
DELETE /api/alert-rules/:id
POST   /api/alert-rules/:id/test
```

## Backtesting APIs

```text
GET  /api/backtest/strategies
POST /api/backtest/run
GET  /api/backtest/results
GET  /api/backtest/results/:id
```

## Operations APIs

```text
GET /api/ops/jobs
GET /api/ops/jobs/:id
POST /api/ops/jobs/:id/retry
GET /api/ops/queues
GET /api/ops/workers
GET /api/ops/scrapers
GET /api/ops/sources
GET /api/ops/data-freshness
GET /api/ops/agents
GET /api/ops/agents/:agentName
GET /api/ops/ai-cost
GET /api/ops/errors
GET /api/ops/traces/:traceId
```

## Admin Source APIs

```text
GET   /api/admin/data-sources
POST  /api/admin/data-sources
PATCH /api/admin/data-sources/:id
POST  /api/admin/data-sources/:id/pause
POST  /api/admin/data-sources/:id/resume
POST  /api/admin/data-sources/:id/health-check
```

## WebSocket/SSE Channels

```text
/ws/ops/jobs
/ws/ops/sources
/ws/ops/agents
/ws/alerts
/ws/market
/ws/timeline/:symbol
```

## Security

Every endpoint must specify:

- Required auth.
- Required permission.
- Tenant scope.
- Rate limit.
- Audit logging requirement.

## API Documentation

Generate OpenAPI only in dev/staging.

Production Swagger must be disabled unless protected.
