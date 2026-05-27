# 07 — Background Automation and Live Operations

## Goal

The portal must show everything happening in the background.

Users/admins must see agents working, scrapers running, jobs queued, failures, retries, and data freshness.

## Automation Principle

All platform intelligence must run automatically:

- No daily uploads.
- No manual refresh required.
- No admin clicking to run normal jobs.
- No hidden cron tasks without UI visibility.
- Every background task must have a database record and visible status.

## Background Job Categories

### Data Collection Jobs

```text
sync_listed_securities_job
collect_market_prices_job
collect_indices_job
collect_egx_disclosures_job
collect_financial_statements_job
collect_egx_news_job
collect_financial_news_job
collect_macro_news_job
collect_social_signals_job
```

### Processing Jobs

```text
normalize_market_data_job
normalize_news_job
normalize_disclosures_job
extract_pdf_text_job
deduplicate_news_job
match_symbols_job
calculate_indicators_job
aggregate_social_metrics_job
data_quality_check_job
```

### AI Jobs

```text
run_symbol_ai_analysis_job
run_hot_stocks_scan_job
run_news_impact_analysis_job
run_disclosure_impact_analysis_job
run_social_sentiment_analysis_job
run_daily_market_summary_job
run_watchlist_analysis_job
```

### Alert Jobs

```text
evaluate_alert_rules_job
send_in_app_alerts_job
send_email_alerts_job
send_push_alerts_job
log_alert_delivery_job
```

### Operations Jobs

```text
source_health_check_job
queue_health_check_job
ai_cost_rollup_job
tenant_usage_rollup_job
backup_job
log_retention_job
```

## Job Lifecycle

Statuses:

```text
scheduled
queued
running
success
failed
retrying
dead_letter
cancelled
skipped
```

Every job must save:

- job_id.
- job_type.
- source_id if applicable.
- tenant_id if tenant-specific.
- status.
- started_at.
- completed_at.
- duration_ms.
- rows_in.
- rows_out.
- errors.
- retry_count.
- worker_name.
- trace_id.
- created_timeline_events_count.

## Live Operations Center

Required screens:

### 1. Background Jobs Dashboard

Show:

- Running jobs.
- Queued jobs.
- Failed jobs.
- Retry jobs.
- Dead-letter jobs.
- Success rate.
- Average duration.
- Last run.
- Next run.
- Worker name.
- Logs link.

### 2. Scraper Monitor

Show:

- Source name.
- Source type.
- Last success.
- Last failure.
- Items collected.
- Items parsed.
- Items rejected.
- Health status.
- Parser errors.
- HTML change warning.

### 3. Agent Operations Center

Show cards for:

- Orchestrator.
- Market Agent.
- Technical Agent.
- News Agent.
- Disclosure Agent.
- Social Agent.
- Macro Agent.
- Risk Agent.
- Contrarian Agent.
- Compliance Agent.
- Summary Agent.

For each:

- Running count.
- Success rate.
- Last output.
- Average latency.
- Error rate.
- Model used.
- Prompt version.
- Cost.

### 4. Queue Dashboard

Show:

- Queue depth.
- Processing rate.
- Failed count.
- Dead letters.
- Retry count.
- Worker count.

### 5. Data Freshness Dashboard

Show freshness per data category:

- Market prices.
- Indices.
- Disclosures.
- News.
- Social.
- Macro.
- Technical indicators.
- AI scores.

Use statuses:

```text
fresh
slightly_stale
stale
critical
unknown
```

### 6. Source Health Center

Show:

- Source status.
- HTTP status.
- Last response time.
- Last error.
- Consecutive failures.
- Rate limit status.
- Terms note.
- Fallback status.

## Realtime Updates

Use WebSocket or SSE channels:

```text
ops.jobs
ops.scrapers
ops.agents
ops.sources
ops.alerts
ops.data_freshness
```

## Admin Actions

Allowed actions:

- Retry failed job.
- Pause source.
- Resume source.
- Disable alert rule.
- View raw snapshot.
- View normalized result.
- View agent output.
- View trace.

Not allowed:

- Manually upload daily price data as normal process.
- Manually create analysis as hidden override.
- Edit AI final score without audit trail.

## Audit for Admin Actions

Every admin operation must create:

```text
admin_action_audit
- admin_user_id
- tenant_id
- action
- target_type
- target_id
- reason
- before_json
- after_json
- created_at
```

## Data Freshness Alerts

Generate platform admin alerts if:

- Market data stale during session.
- Disclosure collector failed more than X times.
- News pipeline has no new data for long time.
- AI jobs failing.
- Queue depth too high.
- Social source blocked.
- Vendor API quota near limit.

## Operations UI Design

Use:

- Status chips.
- Live counters.
- Timeline feed.
- Worker cards.
- Sparkline charts.
- Failure tables.
- Retry buttons.
- Log drawers.
- Trace viewer.
- Source freshness meters.

## No Invisible Automation

If a worker runs in the backend, there must be:

- A job record.
- Logs.
- Metrics.
- UI visibility.
- Audit trail.
