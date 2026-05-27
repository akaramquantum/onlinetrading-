"""
Real-time intraday price collector via Mubasher.info (free, ~15-min delayed).

Runs every 5 min during EGX session (Sun–Thu, 10:00–15:30 Cairo). Snapshots
the live (delayed) price for every active symbol in the universe and inserts
one row per symbol into `price_intraday`. The stock-detail "Today" chart
renders these snapshots as a line over the trading day.
"""
from __future__ import annotations
from datetime import datetime, timezone
import structlog

from celery import Task
from workers.celery_app import celery_app
from providers.mubasher_provider import fetch_quote
from config import get_settings
import psycopg2

logger = structlog.get_logger()


def _conn():
    return psycopg2.connect(get_settings().database_url)


@celery_app.task(
    name="workers.tasks.realtime.collect_realtime_prices",
    bind=True,
    max_retries=0,
    queue="queue.market",
)
def collect_realtime_prices(self: Task):
    """
    Poll Mubasher for every active EGX symbol, write a snapshot to
    `price_intraday`. Designed to be safe to run every 5 minutes.
    """
    conn = _conn()
    started = datetime.now(timezone.utc)
    ok = 0
    fail = 0
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT symbol FROM securities WHERE status='active' ORDER BY is_egx30 DESC, symbol"
            )
            symbols = [r[0] for r in cur.fetchall()]

        for sym in symbols:
            try:
                q = fetch_quote(sym)
                if not q or not q.get("last_price"):
                    fail += 1
                    continue
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO price_intraday
                            (id, symbol, captured_at, last_price, change, change_pct,
                             source_name, is_delayed, created_at)
                        VALUES (gen_random_uuid(), %s, NOW(), %s, %s, %s,
                                'mubasher', %s, NOW())
                        """,
                        (
                            sym,
                            q["last_price"],
                            q.get("change"),
                            q.get("change_pct"),
                            bool(q.get("is_delayed", True)),
                        ),
                    )
                    # Also keep the denormalized fields on the security row in sync.
                    cur.execute(
                        """
                        UPDATE securities
                        SET last_price_egp = %s,
                            last_change_pct = %s,
                            last_updated_at = NOW()
                        WHERE symbol = %s
                        """,
                        (q["last_price"], q.get("change_pct"), sym),
                    )
                conn.commit()
                ok += 1
            except Exception as exc:
                conn.rollback()
                logger.warning("realtime_fetch_failed", symbol=sym, error=str(exc))
                fail += 1

        # Mark freshness
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO data_freshness (id, category, status, last_updated_at, updated_at)
                VALUES (gen_random_uuid(), 'realtime_prices', 'fresh', NOW(), NOW())
                ON CONFLICT (category) DO UPDATE
                SET status='fresh', last_updated_at=NOW(), updated_at=NOW()
                """
            )
        conn.commit()

        duration_ms = int((datetime.now(timezone.utc) - started).total_seconds() * 1000)
        logger.info("realtime_done", ok=ok, fail=fail, duration_ms=duration_ms)
        return {"status": "success", "ok": ok, "fail": fail, "duration_ms": duration_ms}
    finally:
        conn.close()
