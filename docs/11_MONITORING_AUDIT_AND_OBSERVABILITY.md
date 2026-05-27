# 11 — Monitoring, Audit, and Observability

## Goal

Make the platform transparent, auditable, and reliable.

Everything important must be observable.

## Observability Stack

Use:

- Prometheus for metrics.
- Grafana for dashboards.
- Loki for logs.
- Sentry for application errors.
- OpenTelemetry for traces.
- Uptime Kuma or equivalent for external checks.

## Metrics

### Data Metrics

- market_prices_last_update_seconds.
- disclosures_last_update_seconds.
- news_last_update_seconds.
- social_last_update_seconds.
- data_quality_failures_total.
- source_health_status.
- rows_collected_total.
- rows_rejected_total.

### Job Metrics

- jobs_started_total.
- jobs_completed_total.
- jobs_failed_total.
- job_duration_seconds.
- queue_depth.
- dead_letter_count.
- retries_total.

### AI Metrics

- ai_runs_total.
- ai_runs_failed_total.
- ai_agent_latency_seconds.
- ai_tokens_used_total.
- ai_cost_total.
- ai_confidence_average.
- ai_output_validation_failures_total.

### Alert Metrics

- alerts_generated_total.
- alerts_sent_total.
- alerts_failed_total.
- alert_delivery_latency_seconds.
- alerts_opened_total.

### SaaS Metrics

- active_tenants.
- active_users.
- usage_events_total.
- plan_limits_exceeded_total.

## Logs

All services must log:

- request_id.
- tenant_id if applicable.
- user_id if applicable.
- trace_id.
- service_name.
- environment.
- event_type.
- severity.
- message.
- error stack if applicable.

## Tracing

Trace flow:

```text
API request
  → enqueue job
  → worker processing
  → AI agent call
  → database write
  → alert generated
  → websocket update
```

## Audit Requirements

Audit these actions:

- Login.
- Role changes.
- Tenant setting changes.
- Source pause/resume.
- Job retry.
- Alert rule changes.
- AI analysis run.
- Admin access to raw data.
- Subscription changes.
- User invite/remove.
- Data export.

## AI Audit

Every AI analysis must save:

- Input snapshot.
- Agent plan.
- Agent outputs.
- Final decision.
- Prompt version.
- Model version.
- Cost.
- Latency.
- Confidence.
- Risk.
- Compliance result.

## Source Audit

Every collector run must save:

- Source ID.
- URL/API called.
- Status code.
- Started at.
- Completed at.
- Items fetched.
- Items parsed.
- Items rejected.
- Error details.
- Parser version.

## Alert Audit

Every alert must save:

- Rule ID.
- Trigger condition.
- Data snapshot.
- Alert title.
- Alert body.
- Delivery channel.
- Delivery status.
- Sent at.
- Read at.

## Dashboards

### System Health Dashboard

- API uptime.
- Worker status.
- DB status.
- Redis status.
- Queue status.
- Error rate.

### Data Pipeline Dashboard

- Source health.
- Freshness.
- Collection volume.
- Failed parses.
- Symbol match rate.

### AI Dashboard

- Agent success rate.
- Cost by tenant.
- Cost by agent.
- Latency.
- Failed validations.
- Most analyzed symbols.

### Tenant Usage Dashboard

- Users.
- Watchlists.
- Alerts.
- AI runs.
- Storage.
- Plan usage.

## Incident Handling

When source failure occurs:

1. Mark source unhealthy.
2. Create source health event.
3. Create admin alert.
4. Switch fallback if available.
5. Mark dependent analysis as stale.
6. Save incident log.

## Backup Monitoring

Monitor:

- Last backup time.
- Backup size.
- Backup success/failure.
- Restore test status.
- Retention policy.

## Evidence Artifacts

Every release must produce:

- test-results.json
- smoke-results.json
- build-log.txt
- migration-log.txt
- security-check-log.txt
- monitoring-snapshot.json
