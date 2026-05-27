#!/usr/bin/env bash
#
# EGX Portal — one-shot Mac setup script.
#
# Installs all prerequisites, creates the database, installs all dependencies,
# applies migrations, and seeds demo data. Idempotent — safe to re-run.
#
# Usage:  ./scripts/setup.sh
#         (or  make setup)
#
set -euo pipefail
IFS=$'\n\t'

# ─── styling helpers ─────────────────────────────────────────────────────────
BOLD='\033[1m'; DIM='\033[2m'; RED='\033[31m'; GRN='\033[32m'; YEL='\033[33m'; BLU='\033[34m'; RST='\033[0m'
step()  { printf "\n${BOLD}${BLU}▶ %s${RST}\n" "$*"; }
ok()    { printf "${GRN}✓${RST} %s\n" "$*"; }
warn()  { printf "${YEL}!${RST} %s\n" "$*"; }
fail()  { printf "${RED}✗${RST} %s\n" "$*" >&2; }
have()  { command -v "$1" >/dev/null 2>&1; }

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

printf "${BOLD}EGX Portal — Mac setup${RST}\n"
printf "${DIM}Working directory: %s${RST}\n" "$REPO_DIR"

# ─── 1. macOS sanity check ───────────────────────────────────────────────────
if [[ "$(uname -s)" != "Darwin" ]]; then
  warn "This script targets macOS. On Linux most steps work too; on Windows use the WSL or follow docs/setup.md manually."
fi

# ─── 2. Homebrew ─────────────────────────────────────────────────────────────
step "Checking Homebrew"
if have brew; then
  ok "brew $(brew --version | head -1)"
else
  warn "Homebrew not found — installing"
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
  if [[ -x /opt/homebrew/bin/brew ]]; then eval "$(/opt/homebrew/bin/brew shellenv)"; fi
fi

# ─── 3. Runtime tools ────────────────────────────────────────────────────────
step "Installing runtime tools (node@22, python@3.11, postgresql@17, redis, libpq)"
brew_install_if_missing() {
  local pkg="$1"
  if brew list --formula 2>/dev/null | grep -qx "$pkg"; then
    ok "$pkg already installed"
  else
    brew install "$pkg"
    ok "$pkg installed"
  fi
}
brew_install_if_missing node@22
brew_install_if_missing python@3.11
brew_install_if_missing postgresql@17
brew_install_if_missing redis
brew_install_if_missing libpq
# Force-link the versioned tools so `node`, `python3`, `psql` are on PATH
brew link --overwrite --force node@22       >/dev/null 2>&1 || true
brew link --overwrite --force python@3.11   >/dev/null 2>&1 || true
brew link --overwrite --force postgresql@17 >/dev/null 2>&1 || true

# Confirm versions
NODE_V=$(node --version 2>/dev/null  || echo "missing")
PY_V=$(python3 --version 2>/dev/null  || echo "missing")
PG_V=$(psql --version 2>/dev/null    || echo "missing")
ok "node    $NODE_V"
ok "python  $PY_V"
ok "psql    $PG_V"

# ─── 4. Start services ───────────────────────────────────────────────────────
step "Starting Postgres and Redis as background services"
brew services start postgresql@17 >/dev/null 2>&1 || true
brew services start redis         >/dev/null 2>&1 || true
sleep 2
ok "Postgres + Redis started"

# Wait for Postgres to accept connections (up to 30s)
for i in {1..30}; do
  if pg_isready -h localhost >/dev/null 2>&1; then break; fi
  sleep 1
done
if ! pg_isready -h localhost >/dev/null 2>&1; then
  fail "Postgres did not start within 30s. Check 'brew services list'"
  exit 1
fi
ok "Postgres accepting connections"

# Redis reachability
if redis-cli ping 2>/dev/null | grep -q PONG; then
  ok "Redis responding to PING"
else
  warn "Redis not responding — re-run 'brew services restart redis'"
fi

# ─── 5. Database ─────────────────────────────────────────────────────────────
step "Creating PostgreSQL database + user"

# Read the password the project expects
if [[ ! -f .env ]]; then
  fail ".env not found at repo root. Did you run this from the project directory?"
  exit 1
fi
PG_PASS=$(grep -E '^POSTGRES_PASSWORD=' .env | head -1 | cut -d= -f2- | tr -d '"' || true)
if [[ -z "$PG_PASS" ]]; then
  fail "POSTGRES_PASSWORD not set in .env"
  exit 1
fi
DB_NAME=$(grep -E '^POSTGRES_DB=' .env | head -1 | cut -d= -f2- | tr -d '"' || echo "egxportal")
DB_NAME="${DB_NAME:-egxportal}"

# Create the postgres role if missing, set its password, then create the DB
CURRENT_USER="$(whoami)"
psql -d postgres -tc "SELECT 1 FROM pg_roles WHERE rolname='postgres'" 2>/dev/null | grep -q 1 || \
  psql -d postgres -c "CREATE ROLE postgres WITH LOGIN SUPERUSER PASSWORD '$PG_PASS';" >/dev/null
psql -d postgres -c "ALTER USER postgres WITH PASSWORD '$PG_PASS';" >/dev/null
ok "postgres user ready"

if psql -d postgres -tc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" 2>/dev/null | grep -q 1; then
  ok "database '$DB_NAME' already exists"
else
  createdb "$DB_NAME"
  ok "database '$DB_NAME' created"
fi

# Sanity-check the password works as configured in .env
if PGPASSWORD="$PG_PASS" psql -U postgres -h localhost -d "$DB_NAME" -c "SELECT 1" >/dev/null 2>&1; then
  ok "DB connectivity verified via password auth"
else
  fail "Cannot connect to '$DB_NAME' with the .env password. Check pg_hba.conf or run 'brew services restart postgresql@17'."
  exit 1
fi

# ─── 6. Node dependencies ────────────────────────────────────────────────────
step "Installing Node workspaces (backend + frontend + packages/shared)"
npm install
ok "Node deps installed"

# ─── 7. Python venv + deps ───────────────────────────────────────────────────
step "Creating Python venv + installing AI service deps"
if [[ ! -d ai/.venv ]]; then
  python3 -m venv ai/.venv
  ok "virtualenv created at ai/.venv"
else
  ok "ai/.venv already exists"
fi
# shellcheck source=/dev/null
source ai/.venv/bin/activate
pip install --upgrade pip --quiet
pip install -r ai/requirements.txt --quiet
deactivate
ok "Python deps installed"

# ─── 8. Prisma generate + migrate + seed ─────────────────────────────────────
step "Prisma: generate client + apply migrations + seed"
cd backend
npx prisma generate
npx prisma migrate deploy
# Run dev migrate as well so any pending dev migrations are applied
npx prisma migrate dev --skip-seed --name auto >/dev/null 2>&1 || true
npx prisma db seed
cd ..
ok "Database migrated + seeded"

# ─── 9. Done ─────────────────────────────────────────────────────────────────
printf "\n${GRN}${BOLD}Setup complete!${RST}\n"
printf "\nNext steps:\n"
printf "  ${BOLD}make start${RST}      start backend, frontend, AI, Celery worker + beat\n"
printf "  ${BOLD}make status${RST}     check that all services are healthy\n"
printf "  ${BOLD}make logs${RST}       tail logs from all services\n"
printf "  ${BOLD}make stop${RST}       graceful shutdown\n\n"
printf "Then open ${BOLD}http://localhost:3000${RST}\n"
printf "Admin login: ${BOLD}admin@egxdemo.com${RST} / ${BOLD}EGX@demo2026!${RST}\n\n"
printf "${DIM}Optional: load 5 years of historical EGX prices (~10 min, free via Yahoo):${RST}\n"
printf "  cd ai && source .venv/bin/activate && python scripts/backfill_prices.py --range 5y\n\n"
