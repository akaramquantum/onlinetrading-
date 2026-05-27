# EGX AI Decision Intelligence Portal — Production Runbook

This runbook covers day-to-day operation, incident response, and routine
maintenance for the EGX Portal production environment.

> This is decision-support analysis only, not financial advice. All investments
> involve risk. The platform must never instruct users to buy or sell.

---

## 1. System Architecture Overview

The portal is a multi-tenant SaaS composed of the following services:

| Component        | Stack                          | Default port |
|------------------|--------------------------------|--------------|
| Web              | Next.js (App Router) + TS      | 3000         |
| API              | NestJS + TypeScript            | 3001         |
| AI Service       | Python FastAPI                 | 8000         |
| Workers          | Celery / Dramatiq (Python)     | n/a          |
| PostgreSQL       | Postgres + TimescaleDB         | 5432         |
| Redis            | Cache + Celery broker          | 6379         |
| OpenSearch       | Full-text + log search         | 9200         |
| MinIO/S3         | Object storage                 | 9000         |
| Prometheus       | Metrics                        | 9090         |
| Grafana          | Dashboards                     | 3002         |
| Loki             | Logs                           | 3100         |
| Alertmanager     | Alert routing                  | 9093         |

Public market data is global; user-scoped data is isolated per `tenant_id`.

---

## 2. Deployment Process

### 2.1 Docker Compose (single host)

```bash
# Pull the latest images
docker compose -f docker-compose.prod.yml pull

# Apply database migrations
docker compose -f docker-compose.prod.yml run --rm api npm run db:migrate:deploy

# Roll out
docker compose -f docker-compose.prod.yml up -d
```

### 2.2 Kubernetes (multi-node)

```bash
# Render manifests (Helm / Kustomize)
kubectl -n egx-portal-prod apply -k infra/k8s/overlays/prod

# Migrations as a Job
kubectl -n egx-portal-prod apply -f infra/k8s/jobs/migrate.yaml
kubectl -n egx-portal-prod wait --for=condition=complete job/api-migrate --timeout=10m

# Rollout
kubectl -n egx-portal-prod rollout restart deployment/api
kubectl -n egx-portal-prod rollout status deployment/api
```

Deployments are blue/green or rolling at the deployment-controller level; never
hot-patch a running container.

### 2.3 Initial Setup Checklist

- [ ] DNS records for `app.`, `api.`, `ai.` domains
- [ ] TLS certificates issued (Let's Encrypt or your CA)
- [ ] Secrets created (`JWT_SECRET`, `JWT_REFRESH_SECRET`, DB password, Redis password, MinIO keys, third-party API keys)
- [ ] `.env.production` populated; never commit
- [ ] Database created and migrations applied
- [ ] Default tenant + admin user seeded (one-time)
- [ ] Source connectors enabled in the Source Health Center
- [ ] Background workers reporting in Operations Center
- [ ] Prometheus scraping all targets (Status > Targets all UP)
- [ ] Alertmanager receivers tested with a `notify_resolved` round-trip
- [ ] Backups configured (see Section 6)
- [ ] Uptime monitor hitting `/api/v1/health/live`

---

## 3. Health Endpoints Reference

| Endpoint                                    | Purpose                                  | Auth |
|---------------------------------------------|------------------------------------------|------|
| `GET /api/v1/health/live`                   | API liveness                             | No   |
| `GET /api/v1/health/ready`                  | API readiness (deps available)           | No   |
| `GET /api/v1/health/db`                     | Database connectivity check              | No   |
| `GET http://ai-service:8000/health`         | AI service liveness                      | No   |
| `GET /api/v1/operations/jobs/overview`      | Worker / queue summary                   | Yes  |
| `GET /api/v1/operations/sources/health`     | Per-source freshness                     | Yes  |
| `GET /api/metrics`                          | Prometheus scrape (API)                  | No*  |
| `GET http://ai-service:8000/metrics`        | Prometheus scrape (AI)                   | No*  |

\* metrics endpoints should be reachable only on the internal monitoring network.

---

## 4. Common Operations

### 4.1 Restart a service

Docker Compose:

```bash
docker compose -f docker-compose.prod.yml restart api
docker compose -f docker-compose.prod.yml restart ai-service
docker compose -f docker-compose.prod.yml restart worker-default
```

Kubernetes:

```bash
kubectl -n egx-portal-prod rollout restart deployment/api
kubectl -n egx-portal-prod rollout restart deployment/ai-service
kubectl -n egx-portal-prod rollout restart deployment/worker-default
```

### 4.2 View logs

```bash
# Docker Compose
docker logs -f --tail=200 api
docker logs -f --tail=200 ai-service
docker logs -f --tail=200 worker-default

# Kubernetes (single pod)
kubectl -n egx-portal-prod logs -f deployment/api --tail=200

# All pods of a deployment
kubectl -n egx-portal-prod logs -l app=api --tail=200 --max-log-requests=10
```

Aggregated logs are also queryable via Loki/Grafana — prefer that for incident
investigation.

### 4.3 Connect to the database

```bash
# Read-only investigation (preferred)
psql "$DATABASE_RO_URL"

# Read/write (require change ticket)
psql "$DATABASE_URL"
```

For ad-hoc queries that involve TimescaleDB hypertables, prefer `SELECT
time_bucket(...)` over raw `GROUP BY date_trunc(...)`.

### 4.4 Trigger a manual job

Manual triggers exist as emergency overrides only — they are NOT the normal
workflow. Use the Operations Center UI:

1. Open Operations Center > Background Jobs Center
2. Find the job class (e.g. `ScrapeEgxDisclosures`)
3. Click "Trigger Now" — requires `admin` role
4. Confirm the run lands in the running list
5. Verify success in the Source Health Center

### 4.5 Disable a misbehaving scraper

1. Operations Center > Source Health Center
2. Locate the source row
3. Click "Disable" — this sets `sources.enabled = false`
4. Note the incident in the audit log
5. Re-enable once the root cause is fixed

---

## 5. Incident Response

### 5.1 API returns 5xx or is unreachable

1. Check Alertmanager — is this `ApiDown` or `HighErrorRate`?
2. `kubectl get pods -n egx-portal-prod -l app=api` (or `docker ps`)
3. Logs: look for stack traces, OOM kills, panics
4. Verify dependencies:
   - `curl http://postgres-exporter:9187/metrics` for DB
   - `curl http://redis-exporter:9121/metrics` for Redis
5. If DB up, Redis up, but API failing — roll back to last known good image
6. Open a postmortem ticket within 24 hours

### 5.2 AI service unreachable

1. Confirm the FastAPI container is running and healthy
2. `curl http://ai-service:8000/health`
3. Check upstream LLM provider status page
4. Verify rate-limit / quota for the provider key
5. If degraded — flip the feature flag `AI_DEGRADED_MODE=true` so the UI shows a
   banner and avoids enqueuing new analysis tasks

### 5.3 High job failure rate

1. Operations Center > Background Jobs Center > group by error class
2. Identify the failing job class
3. Inspect a representative failed run (raw payload + stack trace)
4. If transient (network, third-party): mass-retry from the UI
5. If a code bug: disable the offending source, file a ticket, roll back if
   recent deploy is the cause

### 5.4 Scraper consistently failing

1. Source Health Center > sort by `last_error_at desc`
2. View the source's last_error message + status code history
3. Disable the source if the upstream site is down or changed schema
4. Open a ticket on the connector module

### 5.5 Database unreachable

1. Confirm the Postgres pod/container is running
2. Check disk pressure: `df -h` (or node-exporter dashboard)
3. Check open connections: `SELECT count(*) FROM pg_stat_activity;`
4. If connection pool exhausted, restart API/worker pods to drop sockets
5. If data corruption suspected — stop writers, restore from the most recent
   backup (see Section 7)

### 5.6 Disk filling up

1. Identify the heavy directory: `du -sh /var/lib/docker/* | sort -h`
2. Rotate logs (Docker logs default to grow unbounded — use `--log-opt max-size`)
3. Archive `background_jobs` older than 30 days:

   ```sql
   INSERT INTO background_jobs_archive
   SELECT * FROM background_jobs WHERE created_at < NOW() - INTERVAL '30 days';
   DELETE FROM background_jobs WHERE created_at < NOW() - INTERVAL '30 days';
   ```

4. Drop unused TimescaleDB chunks: `SELECT drop_chunks('market_ticks', INTERVAL '90 days');`

---

## 6. Backup Procedure

See `docs/backup-restore.md` for the full step-by-step. Summary:

- **Daily** (02:30 UTC, automated):
  `pg_dump egxportal | gzip > /backups/egxportal_$(date +%F).sql.gz`
- **Retention:** 30 days local, 12 months off-site
- **Weekly** (Sundays): copy that day's dump to off-site S3-compatible storage
- **Monthly** (1st of month): test restore on the staging environment and run
  the verification queries listed in `backup-restore.md`

---

## 7. Restore Procedure

```bash
# 1. Spin up a parallel database for restore testing
createdb egxportal_restore

# 2. Restore
gunzip -c /backups/egxportal_2026-05-20.sql.gz | psql egxportal_restore

# 3. Re-create hypertables if the dump was logical (data-only)
# (see backup-restore.md for the TimescaleDB-specific commands)

# 4. Verify
psql egxportal_restore -c "SELECT COUNT(*) FROM tenants;"
psql egxportal_restore -c "SELECT COUNT(*) FROM securities;"
psql egxportal_restore -c "SELECT MAX(created_at) FROM background_jobs;"

# 5. Cut over (only after sign-off)
# - stop API / workers
# - rename current DB
# - rename restored DB to current name
# - start API / workers
# - verify health endpoints
```

---

## 8. Secret Rotation

### 8.1 JWT_SECRET / JWT_REFRESH_SECRET

Rolling rotation (zero downtime):

1. Generate the new secret: `openssl rand -hex 64`
2. Set `JWT_SECRET_NEXT` alongside `JWT_SECRET`; deploy
3. API validates against either, but signs only with the new one
4. Wait at least 24 hours (longer than refresh token lifetime)
5. Remove `JWT_SECRET`, promote `JWT_SECRET_NEXT` to `JWT_SECRET`; deploy

### 8.2 Database credentials

1. Create a new role with identical privileges
2. Update the API and worker configs to use the new role
3. Rolling restart
4. Drop the old role after one full deploy cycle

### 8.3 Third-party API keys (LLM provider, social, news)

1. Generate the new key in the vendor portal
2. Update the secrets store
3. Rolling restart of the AI service / workers
4. Revoke the old key in the vendor portal after 1 hour of healthy usage

---

## 9. Performance Tuning

### 9.1 PostgreSQL

| Parameter           | Suggested start | Notes                                          |
|---------------------|------------------|------------------------------------------------|
| `shared_buffers`    | 25% of RAM       | Up to ~8 GB on dedicated hosts                 |
| `work_mem`          | 16–64 MB         | Per sort/hash; multiply by concurrent queries  |
| `maintenance_work_mem` | 512 MB        | For VACUUM, CREATE INDEX                       |
| `effective_cache_size` | 50–75% of RAM | Helps the planner                              |
| `max_connections`   | 200              | Use pgbouncer to fan in                        |
| `wal_level`         | replica          | Required for streaming replication             |

### 9.2 Celery

- `concurrency`: 2–4 × CPU cores for IO-bound queues; 1× for CPU-heavy AI tasks
- `prefetch_multiplier`: 1 for slow tasks, 4 for fast tasks
- Run separate worker pools per queue (`scraping`, `analysis`, `alerts`,
  `default`) so a slow class can't starve the rest

### 9.3 Redis

- `maxmemory-policy allkeys-lru` for the cache instance
- A separate Redis instance for the Celery broker — do NOT mix cache and broker
- Set `maxmemory` to leave 10% headroom

### 9.4 API (NestJS)

- Enable HTTP keep-alive
- Enable response compression
- Use connection pooling via Prisma datasource URL parameters
- Add a CDN in front of `/api/v1/market/securities` and other public endpoints

### 9.5 AI Service (FastAPI)

- Run with `--workers` equal to CPU count
- Cache LLM responses for identical (prompt, version) pairs (idempotency)
- Stream responses where possible

---

## 10. Compliance & Disclaimer

The portal is decision-support only. Every AI output surface MUST render:

> This is decision-support analysis only, not financial advice. All investments
> involve risk.

Surfaces include:
- Stock Intelligence page
- AI Hot Stocks page
- AI Analysis Audit page
- Email/push alert templates
- PDF / CSV exports

If you find any AI output that says "buy now", "sell now", "guaranteed",
"risk-free", or "sure winner" — treat it as a P0 compliance bug and remove the
content immediately.

See `docs/12_SECURITY_COMPLIANCE_AND_DISCLAIMERS.md` for the full policy.

---

## 11. Contacts

| Role               | Channel                                    |
|--------------------|--------------------------------------------|
| On-call engineer   | PagerDuty schedule `egx-portal-oncall`     |
| Security incidents | security@egx-portal.example.com            |
| Compliance         | compliance@egx-portal.example.com          |
| Product owner      | product@egx-portal.example.com             |

---

## 12. Change Log

| Date       | Change                                | Author        |
|------------|---------------------------------------|---------------|
| 2026-05-20 | Initial runbook (Milestone 10)        | Platform team |
