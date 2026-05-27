"""
AI orchestrator Celery tasks.
Runs on queue.ai.
"""
import structlog
from celery import Task
from workers.celery_app import celery_app
from orchestrator.orchestrator import run_analysis
from config import get_settings
import psycopg2

logger = structlog.get_logger()


def get_db_conn():
    settings = get_settings()
    return psycopg2.connect(settings.database_url)


@celery_app.task(
    name="workers.tasks.ai_agents.analyze_symbol",
    bind=True,
    max_retries=1,
    queue="queue.ai",
)
def analyze_symbol(self: Task, symbol: str, run_id: str = None,
                   triggered_by: str = "scheduled",
                   triggered_by_user_id: str = None,
                   tenant_id: str = None):
    """Run full AI multi-agent analysis for one symbol."""
    logger.info("analyze_symbol_task_start", symbol=symbol)
    return run_analysis(
        symbol=symbol,
        run_id=run_id,
        triggered_by=triggered_by,
        triggered_by_user_id=triggered_by_user_id,
        tenant_id=tenant_id,
    )


@celery_app.task(
    name="workers.tasks.ai_agents.refresh_ai_intraday",
    bind=True,
    max_retries=1,
    queue="queue.ai",
)
def refresh_ai_intraday(self: Task):
    """
    Re-run AI analysis every 30 min during EGX session for EGX30 components.
    Keeps the stock-detail "What To Do Next" panel fresh while the market is
    open without manual refreshes.
    """
    conn = get_db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT symbol FROM securities
                WHERE status = 'active' AND is_egx30 = true
                ORDER BY symbol
                """
            )
            symbols = [row[0] for row in cur.fetchall()]

        logger.info("intraday_refresh_start", symbol_count=len(symbols))
        ok = 0
        failed = 0
        for sym in symbols:
            try:
                run_analysis(symbol=sym, triggered_by="scheduled")
                ok += 1
            except Exception as exc:
                logger.warning("intraday_refresh_failed", symbol=sym, error=str(exc))
                failed += 1
        logger.info("intraday_refresh_done", ok=ok, failed=failed)
        return {"status": "success", "ok": ok, "failed": failed}
    finally:
        conn.close()


@celery_app.task(
    name="workers.tasks.ai_agents.run_daily_market_summary",
    bind=True,
    max_retries=1,
    queue="queue.ai",
)
def run_daily_market_summary(self: Task):
    """
    Run AI analysis for the top 20 active securities (by volume).
    Called daily at 17:30.
    """
    conn = get_db_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT symbol FROM price_daily
                WHERE session_date = (SELECT MAX(session_date) FROM price_daily)
                ORDER BY volume DESC NULLS LAST
                LIMIT 20
                """
            )
            symbols = [row[0] for row in cur.fetchall()]

        if not symbols:
            with conn.cursor() as cur:
                cur.execute("SELECT symbol FROM securities WHERE status='active' LIMIT 20")
                symbols = [row[0] for row in cur.fetchall()]

        logger.info("daily_summary_start", symbol_count=len(symbols))
        results = []
        for sym in symbols:
            try:
                result = run_analysis(symbol=sym, triggered_by="scheduled")
                results.append({"symbol": sym, "label": result.get("final_label"), "status": "ok"})
            except Exception as exc:
                logger.warning("daily_summary_symbol_failed", symbol=sym, error=str(exc))
                results.append({"symbol": sym, "status": "failed", "error": str(exc)})

        logger.info("daily_summary_done", analyzed=len(results))
        return {"status": "success", "results": results}
    finally:
        conn.close()
