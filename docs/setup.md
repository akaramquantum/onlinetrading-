# EGX Portal — Mac Setup Guide

End-to-end setup for **macOS** (Apple Silicon or Intel) — from a fresh machine
to a running stack with frontend, backend, AI service, Celery worker, and
Celery beat.

> **TL;DR — automated path**
> ```bash
> git clone https://github.com/akaramquantum/onlinetrading-.git
> cd onlinetrading-
> make setup           # installs everything (~ 5–10 min)
> make start           # starts all 5 services
> open http://localhost:3000
> ```
> Log in with `admin@egxdemo.com` / `EGX@demo2026!`
>
> Manual walkthrough below if you want to understand each step.

---

## 1. System requirements

| Tool        | Version | Why                                    |
|-------------|---------|----------------------------------------|
| macOS       | 12+     | Apple Silicon or Intel                 |
| RAM         | 8 GB+   | Postgres + Node + Python all together  |
| Disk        | 4 GB+   | 5 years of price history + dependencies|
| Homebrew    | latest  | macOS package manager                  |
| Node.js     | 22+     | Backend (NestJS) + Frontend (Next.js)  |
| Python      | 3.11+   | AI service (FastAPI) + Celery workers  |
| PostgreSQL  | 17      | Primary database                       |
| Redis       | 7+      | Celery broker + cache                  |
| Git         | 2.30+   | (already on macOS)                     |

---

## 2. Install prerequisites

### 2.1 Install Homebrew (if not already installed)

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Apple Silicon Macs may need to add Homebrew to PATH:
```bash
echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile
eval "$(/opt/homebrew/bin/brew shellenv)"
```

### 2.2 Install runtime tools

```bash
brew install node@22 python@3.11 postgresql@17 redis git
brew link --force node@22
brew link --force python@3.11
brew link --force postgresql@17
```

Confirm versions:
```bash
node --version    # v22.x
python3 --version # 3.11.x or higher
psql --version    # PostgreSQL 17.x
redis-cli ping    # → PONG (after starting service below)
```

### 2.3 Start Postgres + Redis as background services

```bash
brew services start postgresql@17
brew services start redis
```

Check they're running:
```bash
brew services list
# postgresql@17   started
# redis           started
```

---

## 3. Clone the repo

```bash
git clone https://github.com/akaramquantum/onlinetrading-.git
cd onlinetrading-
```

---

## 4. Configure environment variables

The repo ships with a working `.env` for local development. If you want to
review or customize anything:

```bash
cat .env              # repo root
cat backend/.env      # NestJS API config
cat frontend/.env.local # Next.js config
cat ai/.env           # FastAPI + Celery config
```

Key values you may want to change:
- `POSTGRES_PASSWORD` — defaults to `Frimeten!!4rdSrai2026!`
- `JWT_SECRET` / `JWT_REFRESH_SECRET` — rotate before production
- AI API keys (`OPENAI_API_KEY`, `DEEPSEEK_API_KEY`, `GEMINI_API_KEY`) —
  for safety, **revoke any keys committed to the public repo and replace them**.

---

## 5. Create the PostgreSQL database

The default DB name is `egxportal` and the user is `postgres`. We'll create
both and set the password from `.env`.

```bash
# Read password from .env
PG_PASS=$(grep '^POSTGRES_PASSWORD=' .env | cut -d= -f2-)

# Create database (using your local OS user)
createdb egxportal

# Set the postgres user's password to match .env
psql -d postgres -c "ALTER USER postgres WITH PASSWORD '$PG_PASS';"
```

If the `postgres` role doesn't exist on a fresh brew install, create it:
```bash
psql -d postgres -c "CREATE ROLE postgres WITH LOGIN SUPERUSER PASSWORD '$PG_PASS';"
```

Test the connection:
```bash
PGPASSWORD="$PG_PASS" psql -U postgres -h localhost -d egxportal -c "SELECT version();"
```

---

## 6. Install dependencies

### 6.1 Node workspaces (root + backend + frontend + packages/shared)

```bash
npm install
```

This installs all Node deps for the root workspace, `backend/`, `frontend/`,
and `packages/shared/` in one go (turborepo + npm workspaces).

### 6.2 Python virtual environment for the AI service

```bash
cd ai
python3 -m venv .venv
source .venv/bin/activate
pip install --upgrade pip
pip install -r requirements.txt
deactivate
cd ..
```

---

## 7. Initialize the database (Prisma)

```bash
cd backend
npx prisma generate    # generates the typed Prisma client
npx prisma migrate dev # applies all 7 migrations → 43 tables
npx prisma db seed     # seeds reference data + demo users
cd ..
```

After seeding you'll see:
```
✓ Data sources seeded
✓ Sectors seeded
✓ Demo tenant seeded
✓ Demo admin user seeded: admin@egxdemo.com / EGX@demo2026!
✓ Demo member user seeded: member@egxdemo.com / Member@2026!
✓ News sources seeded
```

---

## 8. (Optional) Seed historical prices

Without this step the dashboard shows real EGX symbols but no price data. With
it you get **5 years of daily OHLCV for ~70 EGX symbols** (~85,000 bars).

```bash
cd ai
source .venv/bin/activate
python scripts/seed_egx_universe.py       # ~130 EGX symbols in the universe
python scripts/backfill_prices.py --range 5y  # ~10 min, fetches from Yahoo Finance
deactivate
cd ..
```

---

## 9. Start all services

You need **5 long-running processes**. Easiest way:

```bash
make start     # starts all 5 in background, writes PIDs to .pids/
make status    # live health check
make logs      # tail all logs
make stop      # graceful shutdown
```

Or start them manually in 5 separate terminals:

| Terminal | Command | Port |
|---|---|---|
| 1 | `cd backend && npm run dev` | 3001 |
| 2 | `cd frontend && npm run dev` | 3000 |
| 3 | `cd ai && source .venv/bin/activate && uvicorn main:app --reload --port 8000` | 8000 |
| 4 | `cd ai && source .venv/bin/activate && celery -A workers.celery_app worker --loglevel=info -Q queue.market,queue.news,queue.ai,queue.social,queue.alerts,queue.ops` | — |
| 5 | `cd ai && source .venv/bin/activate && celery -A workers.celery_app beat --loglevel=info` | — |

> **Why no `--pool=solo` on Mac?** Mac supports `fork()` natively, so Celery's
> default prefork pool works. The `--pool=solo` flag is only required on Windows.

---

## 10. Verify everything is up

```bash
curl -s http://localhost:3001/api/health/live  | jq    # backend
curl -s http://localhost:3001/api/health/db    | jq    # DB
curl -s http://localhost:8000/health           | jq    # AI service
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:3000  # frontend
```

Or just run:
```bash
make status
```

---

## 11. Open the app

http://localhost:3000

| Role | Email | Password |
|---|---|---|
| Admin | `admin@egxdemo.com` | `EGX@demo2026!` |
| Member | `member@egxdemo.com` | `Member@2026!` |

---

## 12. (Optional) Free-tier intraday for full EGX coverage

Yahoo Finance covers ~72 of the 134 EGX symbols. To cover the rest:

1. Get a free **Twelve Data** key at <https://twelvedata.com/> (free tier: 800 requests/day).
2. Add to `.env`:
   ```
   TWELVE_DATA_API_KEY=your_key_here
   ```
3. Run the supplementary backfill:
   ```bash
   cd ai && source .venv/bin/activate
   python scripts/backfill_prices_twelvedata.py
   ```

Intraday "Today" snapshots are already wired to Mubasher.info (free, ~15 min
delayed) — no key needed. They auto-collect every 5 minutes during EGX session
(Sun–Thu, 10:00–15:30 Cairo).

---

## Troubleshooting

### "EADDRINUSE: address already in use :::3001"
A previous backend process is still alive. Find and kill it:
```bash
lsof -ti:3001 | xargs kill -9
```

### "P1010: User was denied access"
Postgres password doesn't match `.env`. Re-run step 5.

### "Could not find Prisma engine"
The Prisma client wasn't generated. Run:
```bash
cd backend && npx prisma generate
```

### "Memurai is configured to save RDB snapshots but is currently unable to persist to disk"
This is Windows-specific (Memurai). On Mac with native Redis, you won't hit this.

### Celery worker crashes immediately on startup
Mac shouldn't need `--pool=solo`. If you see prefork errors, try
`--pool=threads --concurrency=10` instead. Also confirm Redis is reachable:
```bash
redis-cli ping  # should print PONG
```

### "psycopg2 install error" on Apple Silicon
Install Postgres dev headers first:
```bash
brew install libpq
echo 'export PATH="/opt/homebrew/opt/libpq/bin:$PATH"' >> ~/.zprofile
source ~/.zprofile
pip install psycopg2-binary --no-cache-dir
```

### Dashboard shows "No data"
Run the historical backfill (step 8) — the seed only loads reference data
(sources, sectors, users), not prices.

---

## Tearing down

```bash
make stop                         # stops all services
brew services stop postgresql@17
brew services stop redis
dropdb egxportal                  # destroys the database (be sure!)
```

---

## What's next

- Read [`start_up.md`](../start_up.md) for daily-dev workflow + run commands
- Read [`docs/production-runbook.md`](production-runbook.md) for deployment
- Read [`plan_file.md`](../plan_file.md) for the 10-milestone implementation plan
- Check [`docs/security-checklist.md`](security-checklist.md) before going live
