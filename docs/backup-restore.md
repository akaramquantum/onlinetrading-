# Backup & Restore Procedures

This document covers backups for the EGX Portal production database (PostgreSQL
with the TimescaleDB extension) and the supporting object storage.

> This is decision-support analysis only, not financial advice. All investments
> involve risk.

---

## Objectives

| Metric | Target |
|--------|--------|
| RPO (Recovery Point Objective) | 24 hours (logical dump) / 15 minutes (WAL archiving) |
| RTO (Recovery Time Objective)  | 4 hours |
| Backup retention (local)       | 30 days |
| Backup retention (off-site)    | 12 months |
| Restore test cadence           | Monthly on staging |

---

## 1. PostgreSQL — Daily Logical Backups

### 1.1 Dump command

Run as the `postgres` OS user (or use a dedicated backup role with read-only
access to all relevant tables):

```bash
TIMESTAMP=$(date +%F-%H%M)
DB_NAME=egxportal
OUT=/backups/${DB_NAME}_${TIMESTAMP}.sql.gz

pg_dump \
  --host="$PGHOST" \
  --username="$PGUSER" \
  --format=plain \
  --no-owner \
  --no-privileges \
  --serializable-deferrable \
  "$DB_NAME" \
  | gzip -9 \
  > "$OUT"
```

For TimescaleDB hypertables, `pg_dump` v12+ correctly emits `create_hypertable`
calls. If you use a custom-format dump (`-Fc`), prefer `pg_restore --jobs=4` on
restore.

### 1.2 Encryption

Encrypt the dump with a public key before it leaves the host:

```bash
gpg --batch --yes --recipient ops-backup@egx-portal.example.com \
    --encrypt --output "${OUT}.gpg" "$OUT"
rm "$OUT"
```

Alternative, symmetric:

```bash
openssl enc -aes-256-cbc -pbkdf2 -in "$OUT" -out "${OUT}.enc" \
  -pass file:/etc/egx/backup-key
```

### 1.3 Off-site upload

```bash
aws s3 cp "${OUT}.gpg" "s3://egx-portal-backups/postgres/$(date +%Y)/$(date +%m)/" \
  --storage-class STANDARD_IA \
  --endpoint-url "$S3_ENDPOINT_URL"
```

(For MinIO or any S3-compatible provider, set `--endpoint-url`.)

### 1.4 Cron schedule

Add to `/etc/cron.d/egx-postgres-backup`:

```cron
# Daily at 02:30 UTC
30 2 * * * postgres /usr/local/bin/egx-pg-backup.sh >> /var/log/egx-pg-backup.log 2>&1
```

The wrapper script must:

1. Run the dump (1.1)
2. Encrypt (1.2)
3. Upload off-site (1.3)
4. Delete local files older than 30 days
5. Emit a Prometheus pushgateway metric so the freshness alert can verify it ran

---

## 2. PostgreSQL — Continuous WAL Archiving (RPO 15 min)

Enable WAL archiving for tight RPO:

`postgresql.conf`:

```ini
wal_level = replica
archive_mode = on
archive_command = 'test ! -f /wal-archive/%f && cp %p /wal-archive/%f'
archive_timeout = 900
```

Stream the `/wal-archive/` directory to off-site object storage every 15
minutes. A point-in-time recovery (PITR) becomes possible by combining the most
recent logical/base backup with the WAL stream.

---

## 3. Object Storage (MinIO / S3)

User-uploaded files, scraper raw HTML snapshots, and exported reports live in
object storage. Replicate them either with the provider's native replication
(MinIO `mc mirror`, S3 cross-region replication) or via a nightly job:

```bash
mc mirror --overwrite --remove minio/egx-uploads off-site/egx-uploads
```

Versioning should be enabled on the bucket to protect against accidental
deletes.

---

## 4. Restore Procedure

### 4.1 Prepare a target database

```bash
createdb egxportal_restore
psql egxportal_restore -c "CREATE EXTENSION IF NOT EXISTS timescaledb;"
psql egxportal_restore -c "CREATE EXTENSION IF NOT EXISTS pgvector;"
psql egxportal_restore -c "CREATE EXTENSION IF NOT EXISTS pg_trgm;"
```

### 4.2 Decrypt and restore

```bash
gpg --decrypt egxportal_2026-05-20-0230.sql.gz.gpg \
  | gunzip -c \
  | psql egxportal_restore
```

If a custom-format dump was used:

```bash
pg_restore --dbname=egxportal_restore --jobs=4 --no-owner egxportal_2026-05-20.dump
```

### 4.3 TimescaleDB hypertable considerations

If the dump is data-only (no schema), re-run `create_hypertable` for each
time-series table BEFORE loading data:

```sql
SELECT create_hypertable('market_ticks', 'ts', if_not_exists => TRUE);
SELECT create_hypertable('news_items', 'published_at', if_not_exists => TRUE);
SELECT create_hypertable('background_jobs', 'created_at', if_not_exists => TRUE);
```

If the dump was full (schema + data) via `pg_dump`, hypertables are recreated
automatically.

### 4.4 Verification queries

Always run these immediately after restore. The expected values come from the
last known healthy snapshot — record them as part of the change ticket.

```sql
-- Tenants
SELECT COUNT(*) FROM tenants;             -- expect >= 1

-- Securities (EGX listed companies)
SELECT COUNT(*) FROM securities;           -- expect >= 200

-- Users
SELECT COUNT(*) FROM users;                -- expect >= 1

-- Background jobs recency
SELECT MAX(created_at) FROM background_jobs;  -- should match backup time

-- Latest market tick freshness
SELECT MAX(ts) FROM market_ticks;          -- within the backup window

-- Last news item
SELECT MAX(published_at) FROM news_items;  -- within the backup window

-- Audit trail intact
SELECT COUNT(*) FROM audit_log;            -- expect > 0

-- TimescaleDB hypertables present
SELECT hypertable_name FROM timescaledb_information.hypertables;
```

### 4.5 Cut-over

Only after verification passes:

1. Put the API into maintenance mode (feature flag)
2. Stop the API and worker pods
3. Rename the production DB out of the way
4. Rename the restored DB to the production name
5. Start the API and worker pods
6. Confirm `/api/v1/health/ready` returns 200 and the Operations Center shows
   green
7. Take the API out of maintenance mode

---

## 5. Monthly Restore Drill

On the first business day of each month:

1. Pick the most recent off-site backup
2. Restore it on the staging cluster following Section 4
3. Run the verification queries
4. Record the result in the runbook log

A failed drill is a P1 incident — the team must escalate within one hour.

---

## 6. Roles & Permissions

| Role          | Allowed actions                                    |
|---------------|----------------------------------------------------|
| `backup_role` | `pg_dump` / read-only access                       |
| `dba`         | Run restore on staging                             |
| `oncall`      | Trigger restore on production with two-person sign-off |

GPG keys and S3 credentials are stored in the secrets manager and rotated at
least annually.

---

## 7. Disaster Recovery Summary

In a region-loss scenario:

1. Provision a new database host in the DR region
2. Pull the most recent backup from off-site storage
3. Restore (Section 4)
4. Apply WAL archive replay up to the failure point (PITR)
5. Re-point DNS / load balancers to the new region
6. Communicate via the public status page

Target RTO is 4 hours from declaration of disaster. Target RPO is 15 minutes
assuming WAL archiving is healthy.
