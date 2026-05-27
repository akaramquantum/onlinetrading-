#!/usr/bin/env bash
#
# EGX Portal — health check report for all services.
#
# Usage:  ./scripts/status.sh
#         (or  make status)
#
set -uo pipefail

GRN='\033[32m'; YEL='\033[33m'; RED='\033[31m'; DIM='\033[2m'; BOLD='\033[1m'; RST='\033[0m'
mark_ok()    { printf "  ${GRN}●${RST} %-20s %s\n" "$1" "$2"; }
mark_warn()  { printf "  ${YEL}●${RST} %-20s %s\n" "$1" "$2"; }
mark_down()  { printf "  ${RED}●${RST} %-20s %s\n" "$1" "$2"; }

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_DIR="$REPO_DIR/.pids"

printf "${BOLD}EGX Portal — Service Status${RST}\n\n"

# ─── Infrastructure ──────────────────────────────────────────────────────────
printf "${DIM}Infrastructure${RST}\n"
if pg_isready -h localhost >/dev/null 2>&1; then
  mark_ok "Postgres :5432"  "ready"
else
  mark_down "Postgres :5432" "not running"
fi
if redis-cli ping 2>/dev/null | grep -q PONG; then
  mark_ok "Redis :6379"     "PONG"
else
  mark_down "Redis :6379"    "not running"
fi

# ─── Application services ────────────────────────────────────────────────────
printf "\n${DIM}Application${RST}\n"

probe() {
  # $1 = name, $2 = url, $3 = pid file slug
  local name="$1" url="$2" slug="$3"
  local pidfile="$PID_DIR/$slug.pid"
  local pid_info=""
  if [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    pid_info=" (PID $(cat "$pidfile"))"
  fi
  if status=$(curl -sf -m 5 "$url" 2>/dev/null); then
    mark_ok   "$name"  "OK  $pid_info"
  else
    mark_down "$name"  "DOWN$pid_info  ($url)"
  fi
}
probe "Backend :3001"   "http://localhost:3001/api/health/live"  backend
probe "  + DB"          "http://localhost:3001/api/health/db"    backend
probe "AI service :8000" "http://localhost:8000/health/live"     ai-service
probe "Frontend :3000"  "http://localhost:3000"                  frontend

# ─── Background workers (PID only — no HTTP probe) ──────────────────────────
printf "\n${DIM}Background workers${RST}\n"
for svc in celery-worker celery-beat; do
  pidfile="$PID_DIR/$svc.pid"
  if [[ -f "$pidfile" ]] && kill -0 "$(cat "$pidfile")" 2>/dev/null; then
    mark_ok "$svc" "running (PID $(cat "$pidfile"))"
  else
    mark_down "$svc" "not running"
  fi
done

# ─── DB row counts ───────────────────────────────────────────────────────────
PG_PASS=$(grep -E '^POSTGRES_PASSWORD=' "$REPO_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"' || true)
DB_NAME=$(grep -E '^POSTGRES_DB=' "$REPO_DIR/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"' || echo "egxportal")
if [[ -n "$PG_PASS" ]] && pg_isready -h localhost >/dev/null 2>&1; then
  COUNTS=$(PGPASSWORD="$PG_PASS" psql -U postgres -h localhost -d "$DB_NAME" -t -c \
    "SELECT 'securities:'||COUNT(*) FROM securities UNION ALL
     SELECT 'price_daily:'||COUNT(*) FROM price_daily UNION ALL
     SELECT 'price_intraday:'||COUNT(*) FROM price_intraday UNION ALL
     SELECT 'technical_indicators:'||COUNT(*) FROM technical_indicators UNION ALL
     SELECT 'ai_analysis_runs:'||COUNT(*) FROM ai_analysis_runs WHERE status='completed'" 2>/dev/null || true)
  if [[ -n "${COUNTS// }" ]]; then
    printf "\n${DIM}Data${RST}\n"
    echo "$COUNTS" | sed 's/^[[:space:]]*/  /'
  fi
fi

printf "\n"
