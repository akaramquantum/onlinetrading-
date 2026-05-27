#!/usr/bin/env bash
#
# EGX Portal — start all 5 long-running services in the background.
# PIDs are recorded under .pids/ for clean shutdown via scripts/stop.sh.
# Logs are written to .logs/.
#
# Usage:  ./scripts/start.sh
#         (or  make start)
#
set -euo pipefail

GRN='\033[32m'; YEL='\033[33m'; RED='\033[31m'; BLU='\033[34m'; BOLD='\033[1m'; DIM='\033[2m'; RST='\033[0m'
log_step() { printf "\n${BOLD}${BLU}▶ %s${RST}\n" "$*"; }
ok()       { printf "${GRN}✓${RST} %s\n" "$*"; }
warn()     { printf "${YEL}!${RST} %s\n" "$*"; }
fail()     { printf "${RED}✗${RST} %s\n" "$*" >&2; }

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

PID_DIR="$REPO_DIR/.pids"
LOG_DIR="$REPO_DIR/.logs"
mkdir -p "$PID_DIR" "$LOG_DIR"

# ─── Helpers ─────────────────────────────────────────────────────────────────
# Start a background command; record PID + log.
#   $1 = service name (slug)
#   $2 = working directory (relative to repo)
#   $3 = command to run (single string, eval'd in a subshell)
start_svc() {
  local name="$1" workdir="$2" cmd="$3"
  local pidfile="$PID_DIR/$name.pid"
  local logfile="$LOG_DIR/$name.log"

  if [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    warn "$name already running (PID $(cat "$pidfile")) — skipping"
    return 0
  fi

  printf "${DIM}  spawning %s ...${RST}\n" "$name"
  (
    cd "$REPO_DIR/$workdir"
    # `nohup` keeps it alive after the shell exits; `setsid` for clean process group
    if command -v setsid >/dev/null 2>&1; then
      setsid bash -c "$cmd" >"$logfile" 2>&1 &
    else
      nohup bash -c "$cmd" >"$logfile" 2>&1 &
    fi
    echo $! >"$pidfile"
  )
  sleep 0.5
  if kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    ok "$name started (PID $(cat "$pidfile"), log: .logs/$name.log)"
  else
    fail "$name failed to start — see .logs/$name.log"
    return 1
  fi
}

wait_for() {
  local name="$1" check="$2" max="${3:-60}"
  for ((i = 0; i < max; i++)); do
    if eval "$check" >/dev/null 2>&1; then
      ok "$name ready"
      return 0
    fi
    sleep 1
  done
  warn "$name did not become ready in ${max}s (continuing anyway — check .logs/$name.log)"
}

# ─── Pre-flight: Postgres + Redis ────────────────────────────────────────────
log_step "Pre-flight: infrastructure"
if ! pg_isready -h localhost >/dev/null 2>&1; then
  warn "Postgres not running — starting via brew"
  brew services start postgresql@17 >/dev/null 2>&1 || true
  sleep 2
fi
if pg_isready -h localhost >/dev/null 2>&1; then ok "Postgres ready"; else fail "Postgres did not start"; exit 1; fi

if ! redis-cli ping 2>/dev/null | grep -q PONG; then
  warn "Redis not running — starting via brew"
  brew services start redis >/dev/null 2>&1 || true
  sleep 2
fi
if redis-cli ping 2>/dev/null | grep -q PONG; then ok "Redis ready"; else fail "Redis did not start"; exit 1; fi

# ─── 1. Backend ──────────────────────────────────────────────────────────────
log_step "Starting backend (NestJS, :3001)"
start_svc backend backend 'npm run dev'

# ─── 2. AI service ───────────────────────────────────────────────────────────
log_step "Starting AI service (FastAPI, :8000)"
start_svc ai-service ai \
  'source .venv/bin/activate && exec uvicorn main:app --host 0.0.0.0 --port 8000'

# ─── 3. Celery worker ────────────────────────────────────────────────────────
log_step "Starting Celery worker"
start_svc celery-worker ai \
  'source .venv/bin/activate && exec celery -A workers.celery_app worker --loglevel=info -Q queue.market,queue.news,queue.ai,queue.social,queue.alerts,queue.ops'

# ─── 4. Celery beat ──────────────────────────────────────────────────────────
log_step "Starting Celery beat scheduler"
start_svc celery-beat ai \
  'source .venv/bin/activate && exec celery -A workers.celery_app beat --loglevel=info'

# ─── 5. Frontend ─────────────────────────────────────────────────────────────
log_step "Starting frontend (Next.js, :3000)"
start_svc frontend frontend 'npm run dev'

# ─── Readiness probes ────────────────────────────────────────────────────────
log_step "Waiting for services to come online"
wait_for backend  'curl -sf http://localhost:3001/api/health/live' 60
wait_for ai       'curl -sf http://localhost:8000/health/live'     60
wait_for frontend 'curl -sf http://localhost:3000'                  90

# ─── Summary ─────────────────────────────────────────────────────────────────
printf "\n${BOLD}${GRN}All services started${RST}\n\n"
printf "  ${BOLD}Frontend${RST}    http://localhost:3000\n"
printf "  ${BOLD}Backend${RST}     http://localhost:3001/api/v1\n"
printf "  ${BOLD}Backend docs${RST} http://localhost:3001/api/docs\n"
printf "  ${BOLD}AI service${RST}  http://localhost:8000/docs\n\n"
printf "Logs:    ${DIM}make logs${RST}   (or  tail -f .logs/<service>.log)\n"
printf "Status:  ${DIM}make status${RST}\n"
printf "Stop:    ${DIM}make stop${RST}\n\n"
printf "Login: ${BOLD}admin@egxdemo.com${RST} / ${BOLD}EGX@demo2026!${RST}\n"
