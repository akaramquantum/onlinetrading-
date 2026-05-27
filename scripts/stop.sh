#!/usr/bin/env bash
#
# EGX Portal — gracefully stop all background services started by start.sh.
#
# Usage:  ./scripts/stop.sh
#         (or  make stop)
#
set -uo pipefail

GRN='\033[32m'; YEL='\033[33m'; RED='\033[31m'; BOLD='\033[1m'; RST='\033[0m'
ok()    { printf "${GRN}✓${RST} %s\n" "$*"; }
warn()  { printf "${YEL}!${RST} %s\n" "$*"; }
fail()  { printf "${RED}✗${RST} %s\n" "$*" >&2; }

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
PID_DIR="$REPO_DIR/.pids"
mkdir -p "$PID_DIR"

SERVICES=(frontend backend ai-service celery-worker celery-beat)

stop_svc() {
  local name="$1"
  local pidfile="$PID_DIR/$name.pid"

  if [[ ! -f "$pidfile" ]]; then
    warn "$name not running (no pidfile)"
    return 0
  fi

  local pid
  pid="$(cat "$pidfile")"
  if ! kill -0 "$pid" 2>/dev/null; then
    warn "$name pid $pid is dead — cleaning pidfile"
    rm -f "$pidfile"
    return 0
  fi

  # Try graceful SIGTERM first
  kill -TERM "$pid" 2>/dev/null || true

  # Some services (Node, uvicorn) spawn child processes — also kill the process group
  kill -TERM -- "-$pid" 2>/dev/null || true

  # Wait up to 10 s for clean exit, then SIGKILL
  for i in {1..10}; do
    if ! kill -0 "$pid" 2>/dev/null; then break; fi
    sleep 1
  done
  if kill -0 "$pid" 2>/dev/null; then
    warn "$name didn't exit gracefully — sending SIGKILL"
    kill -KILL "$pid" 2>/dev/null || true
    kill -KILL -- "-$pid" 2>/dev/null || true
  fi
  rm -f "$pidfile"
  ok "$name stopped"
}

printf "${BOLD}Stopping EGX Portal services...${RST}\n\n"

# Stop in reverse order (frontend → backend → services it depends on)
for svc in "${SERVICES[@]}"; do
  stop_svc "$svc"
done

# Belt-and-suspenders: kill any leftover processes by port / command pattern.
# These cover edge cases where pidfiles were stale or processes detached.
PORTS=(3000 3001 8000)
for port in "${PORTS[@]}"; do
  pids=$(lsof -ti tcp:"$port" 2>/dev/null || true)
  if [[ -n "$pids" ]]; then
    kill -KILL $pids 2>/dev/null || true
    warn "killed straggler on :$port (PIDs: $(echo "$pids" | tr '\n' ' '))"
  fi
done

# Stray celery processes
pkill -f 'celery.*workers.celery_app' 2>/dev/null && warn "killed stray celery process(es)" || true

printf "\n${GRN}${BOLD}All services stopped${RST}\n"
printf "Infrastructure (Postgres + Redis) is still running via brew services.\n"
printf "To stop those too:  ${BOLD}brew services stop postgresql@17 && brew services stop redis${RST}\n"
