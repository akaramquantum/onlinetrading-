# 08 — Database ERD and Data Model

## Database Strategy

Use:

- PostgreSQL for core relational data.
- TimescaleDB for time-series price/intraday data.
- Redis for queue/cache/locks.
- OpenSearch for full-text search.
- pgvector for embeddings.
- MinIO/S3 for raw documents.

## Naming Rules

- Tables use snake_case.
- Primary key: `id uuid`.
- Tenant-specific tables include `tenant_id`.
- Most user-facing tables include `org_id`.
- Audit fields required:
  - created_at
  - updated_at
  - created_by
  - updated_by

## SaaS Tables

```sql
tenants
organizations
users
roles
permissions
role_permissions
user_roles
plans
subscriptions
tenant_settings
feature_flags
usage_events
```

## Market Tables

```sql
securities
security_aliases
sectors
indices
market_sessions
price_daily
price_intraday
index_prices
technical_indicators
stock_scores
```

## News Tables

```sql
news_sources
news_articles_raw
news_articles
news_article_symbols
news_clusters
news_cluster_articles
news_ai_analysis
```

## Disclosure Tables

```sql
disclosure_sources
company_disclosures_raw
company_disclosures
disclosure_symbol_links
financial_statements
corporate_actions
disclosure_ai_analysis
```

## Social Tables

```sql
social_sources
social_posts
social_symbol_links
social_sentiment_results
social_symbol_metrics
social_keywords
```

## AI Tables

```sql
ai_analysis_runs
ai_agent_outputs
ai_orchestrator_decisions
ai_prompt_versions
ai_model_versions
ai_cost_events
ai_input_snapshots
```

## Timeline Tables

```sql
stock_timeline_events
tenant_timeline_views
```

## Alerts Tables

```sql
alert_rules
alerts
alert_delivery_logs
notification_channels
user_notification_preferences
```

## Watchlist and Portfolio Tables

```sql
watchlists
watchlist_symbols
portfolio_accounts
portfolio_positions
portfolio_transactions
```

Portfolio is tracking only, not trade execution.

## Operations Tables

```sql
background_jobs
worker_heartbeats
scraper_runs
source_health_checks
data_quality_checks
queue_metrics
admin_action_audit
system_audit_logs
```

## Key Table Details

### securities

```text
id
symbol
isin
company_name_ar
company_name_en
sector_id
market
board
currency
status
listing_date
source_id
created_at
updated_at
```

### price_intraday

```text
id
symbol
timestamp
open
high
low
close
last
volume
turnover
trades_count
source_id
quality_score
created_at
```

### company_disclosures

```text
id
source_id
symbol
title
published_at
document_url
document_type
raw_text
normalized_text
pdf_object_path
content_hash
event_type
created_at
updated_at
```

### ai_analysis_runs

```text
id
tenant_id nullable for global
org_id nullable
symbol
trigger_type
status
started_at
completed_at
duration_ms
final_label
final_score
confidence_score
risk_score
model_cost
trace_id
error_message
created_at
```

### ai_agent_outputs

```text
id
analysis_run_id
agent_name
status
input_snapshot_id
output_json
confidence_score
risk_score
model_name
model_version
prompt_version
started_at
completed_at
duration_ms
error_message
created_at
```

### stock_timeline_events

```text
id
tenant_id nullable
symbol
event_type
event_time
title
description
source_type
source_id
analysis_run_id
confidence_score
risk_score
payload_json
created_at
```

### background_jobs

```text
id
job_type
queue_name
status
source_id nullable
tenant_id nullable
org_id nullable
scheduled_at
started_at
completed_at
duration_ms
attempt
max_attempts
worker_name
input_json
output_json
error_message
trace_id
created_at
```

### source_health_checks

```text
id
source_id
status
checked_at
latency_ms
http_status
last_success_at
last_failure_at
consecutive_failures
message
created_at
```

## Indexing Strategy

Add indexes:

- securities(symbol)
- price_intraday(symbol, timestamp)
- price_daily(symbol, session_date)
- company_disclosures(symbol, published_at)
- news_articles(published_at)
- news_article_symbols(symbol, article_id)
- social_symbol_metrics(symbol, bucket_start)
- ai_analysis_runs(symbol, started_at)
- stock_timeline_events(symbol, event_time)
- background_jobs(status, job_type)
- source_health_checks(source_id, checked_at)

## Data Retention

Suggested:

- Raw social posts: 30-90 days depending on policy.
- Social aggregates: keep long term.
- Raw HTML snapshots: 90-180 days.
- Normalized news: long term with source references.
- Price data: long term.
- AI analysis runs: long term.
- Logs: 30-90 days.
- Audit logs: long term.

## Migration Rule

Every schema change must include:

- Migration file.
- Rollback plan if tool supports.
- Updated ERD section.
- Tests.
- Evidence log.
