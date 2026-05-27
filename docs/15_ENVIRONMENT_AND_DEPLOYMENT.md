# 15 — Environment and Deployment

## Environments

Use:

- local
- development
- staging
- production

## Required Services

### Application

- frontend-web
- backend-api
- ai-service
- worker-service
- scheduler-service

### Infrastructure

- PostgreSQL
- TimescaleDB extension
- Redis
- OpenSearch
- MinIO/S3
- Prometheus
- Grafana
- Loki
- Sentry
- Reverse proxy

## Docker Compose for Development

Must include:

- postgres
- redis
- opensearch
- minio
- backend
- frontend
- ai-service
- worker
- scheduler

## Environment Variables

Create `.env.example`.

Required categories:

```text
APP_ENV
APP_URL
API_URL
DATABASE_URL
REDIS_URL
OPENSEARCH_URL
MINIO_ENDPOINT
MINIO_ACCESS_KEY
MINIO_SECRET_KEY
JWT_SECRET
JWT_REFRESH_SECRET
LLM_PROVIDER
LLM_API_KEY
EMAIL_HOST
EMAIL_PORT
EMAIL_USER
EMAIL_PASSWORD
SOURCE_RATE_LIMITS
```

## Production Requirements

Minimum for early MVP:

- 2-4 vCPU.
- 8-16 GB RAM.
- 100-250 GB SSD.
- Managed backups.
- Monitoring.
- HTTPS.
- Separate DB storage.

For higher usage:

- Separate database server.
- Separate worker nodes.
- Separate OpenSearch node.
- Object storage.
- Load balancer.
- Horizontal scaling for workers.

## Deployment Rules

- No secrets in git.
- Use migrations.
- Run smoke tests after deploy.
- Run health checks.
- Backup before major migration.
- Use blue/green or rolling deployment if possible.
- Keep logs.

## CI/CD Gates

Pipeline must run:

- install.
- lint.
- typecheck.
- test.
- build.
- migration check.
- secret scan.
- docker build.
- smoke test if environment available.

## Health Endpoints

Required:

```text
GET /health
GET /health/db
GET /health/redis
GET /health/queue
GET /health/sources
GET /health/ai
```

## Backup

Backup:

- PostgreSQL.
- MinIO raw files.
- OpenSearch snapshots if needed.
- Environment config excluding secrets.
- Evidence artifacts.

## Restore Test

At least periodically:

- Restore database to staging.
- Verify migrations.
- Verify login.
- Verify market dashboard.
- Verify AI audit reads.

## Scaling

Scale independently:

- frontend replicas.
- backend replicas.
- AI service replicas.
- worker replicas.
- collector workers.
- queue workers.

## Worker Scaling Strategy

Separate queues:

```text
queue.market
queue.news
queue.disclosures
queue.social
queue.ai
queue.alerts
queue.ops
```

Scale high-volume queues independently.

## Variable Reference from .env.example

All environment values used by the EGX AI Decision Intelligence Portal are derived from the project `.env.example` file located at the repository root.

The `.env.example` serves as the canonical reference for:

- Required variable names and their expected format.
- Default values safe for local development.
- Groupings by service/concern.

### Categories defined in .env.example

```text
# Application
APP_NAME, APP_ENV, APP_URL, API_URL, AI_SERVICE_URL, NODE_ENV

# Database (PostgreSQL + TimescaleDB)
DATABASE_URL, POSTGRES_USER, POSTGRES_PASSWORD, POSTGRES_DB, POSTGRES_PORT

# Redis
REDIS_URL, REDIS_PORT

# OpenSearch
OPENSEARCH_URL, OPENSEARCH_USERNAME, OPENSEARCH_PASSWORD

# MinIO / Object Storage
MINIO_ENDPOINT, MINIO_PORT, MINIO_ACCESS_KEY, MINIO_SECRET_KEY, MINIO_USE_SSL
MINIO_BUCKET_RAW, MINIO_BUCKET_EVIDENCE

# Backend API (NestJS)
PORT, FRONTEND_URL

# Authentication
JWT_SECRET, JWT_REFRESH_SECRET, JWT_ACCESS_EXPIRES_IN, JWT_REFRESH_EXPIRES_IN

# AI Providers
LLM_PROVIDER, OPENAI_API_KEY, OPENAI_MODEL
DEEPSEEK_API_URL, DEEPSEEK_API_KEY
GEMINI_API_KEY, ANTHROPIC_API_KEY

# Email (SMTP)
SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM

# Celery / Workers (Python)
CELERY_BROKER_URL, CELERY_RESULT_BACKEND

# Monitoring
PROMETHEUS_PORT, GRAFANA_PORT, GRAFANA_ADMIN_PASSWORD

# Sentry
SENTRY_DSN, SENTRY_ENVIRONMENT

# Feature Flags
FEATURE_SOCIAL_INTELLIGENCE, FEATURE_BACKTESTING
FEATURE_ADVANCED_ALERTS, FEATURE_OPERATIONS_CENTER, FEATURE_REAL_TIME_DATA

# Uploads / Storage
UPLOAD_DIR, MAX_FILE_SIZE_MB

# Rate Limits
RATE_LIMIT_WINDOW_MS, RATE_LIMIT_MAX
```

### Usage rules

- Copy `.env.example` to `.env` for local development.
- Never commit `.env` to version control (`.gitignore` excludes it).
- `.env.example` must stay up to date whenever new variables are added.
- In CI/CD, inject secrets via environment-specific secret stores (GitHub Actions secrets, Kubernetes secrets, etc.).
- In Docker Compose, services consume `.env` via `env_file: .env`.
- Production secrets must never appear in `.env.example` — use placeholder values or empty strings.
