# EGX Portal — unified developer CLI.
# Run `make` (or `make help`) for the menu.

.DEFAULT_GOAL := help
SHELL := /bin/bash

.PHONY: help setup start stop restart status logs logs-backend logs-frontend logs-ai logs-worker logs-beat \
        migrate seed backfill typecheck push clean nuke db-shell

help:  ## Show this menu
	@printf "\n\033[1mEGX Portal — Make targets\033[0m\n\n"
	@awk 'BEGIN {FS = ":.*?## "} /^[a-zA-Z_-]+:.*?## / {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}' $(MAKEFILE_LIST)
	@printf "\n  \033[2mFirst time?  make setup → make start → open http://localhost:3000\033[0m\n\n"

# ─── Setup & lifecycle ───────────────────────────────────────────────────────

setup:  ## One-shot setup (brew + node + python + postgres + redis + deps + migrate + seed)
	@bash scripts/setup.sh

start:  ## Start backend, frontend, AI, Celery worker + beat
	@bash scripts/start.sh

stop:  ## Gracefully stop all services
	@bash scripts/stop.sh

restart: stop start  ## Stop and start everything

status:  ## Health check all services + DB row counts
	@bash scripts/status.sh

# ─── Logs ────────────────────────────────────────────────────────────────────

logs:  ## Tail all service logs together
	@touch .logs/backend.log .logs/frontend.log .logs/ai-service.log .logs/celery-worker.log .logs/celery-beat.log
	@tail -f .logs/*.log

logs-backend:   ## Tail backend log
	@tail -f .logs/backend.log

logs-frontend:  ## Tail frontend log
	@tail -f .logs/frontend.log

logs-ai:        ## Tail AI service log
	@tail -f .logs/ai-service.log

logs-worker:    ## Tail Celery worker log
	@tail -f .logs/celery-worker.log

logs-beat:      ## Tail Celery beat log
	@tail -f .logs/celery-beat.log

# ─── Database ────────────────────────────────────────────────────────────────

migrate:  ## Apply Prisma migrations
	@cd backend && npx prisma migrate dev

seed:  ## Re-seed reference data + demo users (admin@egxdemo.com / EGX@demo2026!)
	@cd backend && npx prisma db seed

backfill:  ## Backfill 5 years of EGX historical prices from Yahoo Finance (~10 min)
	@cd ai && source .venv/bin/activate && python scripts/backfill_prices.py --range 5y

db-shell:  ## Open psql shell on the egxportal database
	@PGPASSWORD=$$(grep '^POSTGRES_PASSWORD=' .env | cut -d= -f2-) \
		psql -U postgres -h localhost -d egxportal

# ─── Dev helpers ─────────────────────────────────────────────────────────────

typecheck:  ## TypeScript check on backend + frontend
	@cd backend  && npx tsc --noEmit && echo "✓ backend  0 errors"
	@cd frontend && npx tsc --noEmit && echo "✓ frontend 0 errors"

push:  ## git add + commit + push (use MSG="your message", default: WIP)
	@git add -A && git commit -m "$${MSG:-WIP}" && git push

# ─── Cleanup ─────────────────────────────────────────────────────────────────

clean:  ## Remove logs and PIDs (services must be stopped first)
	@$(MAKE) stop >/dev/null 2>&1 || true
	@rm -rf .logs .pids
	@echo "✓ cleaned .logs and .pids"

nuke:  ## DANGEROUS — drops database + removes node_modules + venv (run setup again after)
	@printf "\033[31m\033[1m⚠  This will DROP the egxportal database and delete all node_modules + .venv.\033[0m\n"
	@printf "Type 'nuke' to confirm: " && read ans && [ "$$ans" = "nuke" ] || (echo "cancelled"; exit 1)
	@$(MAKE) stop >/dev/null 2>&1 || true
	@dropdb egxportal 2>/dev/null || true
	@rm -rf node_modules backend/node_modules frontend/node_modules packages/shared/node_modules ai/.venv .logs .pids
	@echo "✓ nuked. Run 'make setup' to rebuild."
