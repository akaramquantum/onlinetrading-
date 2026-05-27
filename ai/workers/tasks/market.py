"""
Market data collection tasks.
These run on the queue.market Celery queue.
"""

import structlog
from datetime import date, datetime
from celery import Task
from workers.celery_app import celery_app
from providers.yahoo_finance_provider import YahooFinanceProvider, EGX_KNOWN_SYMBOLS
from providers.egx_website_provider import EgxWebsiteProvider
from config import get_settings
import psycopg2
import json

logger = structlog.get_logger()


def get_db_conn():
    settings = get_settings()
    return psycopg2.connect(settings.database_url)


def record_job_start(conn, job_type: str, worker_name: str) -> str:
    """Insert a background job record and return its ID."""
    import uuid
    job_id = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO background_jobs (id, job_type, status, started_at, retry_count, worker_name, created_at)
            VALUES (%s, %s, 'running', NOW(), 0, %s, NOW())
            """,
            (job_id, job_type, worker_name),
        )
    conn.commit()
    return job_id


def record_job_done(conn, job_id: str, status: str, rows_in: int = 0, rows_out: int = 0, error: str = None):
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE background_jobs
            SET status=%s, completed_at=NOW(),
                duration_ms=EXTRACT(EPOCH FROM (NOW()-started_at))*1000,
                rows_in=%s, rows_out=%s, errors=%s
            WHERE id=%s
            """,
            (status, rows_in, rows_out, error, job_id),
        )
    conn.commit()


def update_data_freshness(conn, category: str, status: str = "fresh"):
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO data_freshness (id, category, status, last_updated_at, updated_at)
            VALUES (gen_random_uuid(), %s, %s, NOW(), NOW())
            ON CONFLICT (category) DO UPDATE
            SET status=%s, last_updated_at=NOW(), updated_at=NOW()
            """,
            (category, status, status),
        )
    conn.commit()


@celery_app.task(
    name="workers.tasks.market.sync_listed_securities",
    bind=True,
    max_retries=3,
    queue="queue.market",
)
def sync_listed_securities(self: Task):
    """
    Sync EGX listed securities from EGX website + Yahoo Finance known symbols.
    Upserts into the securities table.
    """
    provider = EgxWebsiteProvider()
    conn = get_db_conn()
    job_id = record_job_start(conn, "sync_listed_securities_job", worker_name="celery-market")

    try:
        logger.info("sync_securities_start")
        securities = provider.fetch_securities()
        logger.info("sync_securities_fetched", count=len(securities))

        rows_upserted = 0
        with conn.cursor() as cur:
            # Get sector ID map
            cur.execute("SELECT code, id FROM sectors")
            sector_map = {row[0]: row[1] for row in cur.fetchall()}

            # Get source ID
            cur.execute("SELECT id FROM data_sources WHERE name=%s", (provider.name,))
            row = cur.fetchone()
            source_id = row[0] if row else None

            for sec in securities:
                sector_id = sector_map.get(sec.sector_code) if sec.sector_code else None
                cur.execute(
                    """
                    INSERT INTO securities (
                        id, symbol, isin, company_name_en, company_name_ar,
                        sector_id, market, board, currency, status, source_id,
                        created_at, updated_at
                    ) VALUES (
                        gen_random_uuid(), %s, %s, %s, %s,
                        %s, %s, %s, %s, %s, %s,
                        NOW(), NOW()
                    )
                    ON CONFLICT (symbol) DO UPDATE SET
                        company_name_en = EXCLUDED.company_name_en,
                        company_name_ar = EXCLUDED.company_name_ar,
                        sector_id = EXCLUDED.sector_id,
                        updated_at = NOW()
                    """,
                    (
                        sec.symbol, sec.isin, sec.company_name_en, sec.company_name_ar,
                        sector_id, sec.market, sec.board, sec.currency, sec.status, source_id,
                    ),
                )
                rows_upserted += 1

        conn.commit()
        update_data_freshness(conn, "market_prices", "fresh")
        record_job_done(conn, job_id, "success", rows_in=len(securities), rows_out=rows_upserted)
        logger.info("sync_securities_done", rows_upserted=rows_upserted)
        return {"status": "success", "rows_upserted": rows_upserted}

    except Exception as exc:
        logger.error("sync_securities_failed", error=str(exc))
        # Reset the transaction before recording job failure — otherwise the
        # follow-up UPDATE runs in the aborted transaction and raises
        # InFailedSqlTransaction, masking the real cause.
        try:
            conn.rollback()
        except Exception:
            pass
        try:
            record_job_done(conn, job_id, "failed", error=str(exc))
        except Exception:
            pass
        raise self.retry(exc=exc, countdown=60) from exc
    finally:
        conn.close()


@celery_app.task(
    name="workers.tasks.market.collect_market_prices",
    bind=True,
    max_retries=3,
    queue="queue.market",
)
def collect_market_prices(self: Task):
    """
    Collect latest EGX price data from Yahoo Finance.
    Only collects symbols already in the securities table.
    """
    provider = YahooFinanceProvider()

    if not provider.is_egx_session_open():
        logger.info("market_prices_skipped", reason="outside_session")
        return {"status": "skipped", "reason": "outside_session_hours"}

    conn = get_db_conn()
    job_id = record_job_start(conn, "collect_market_prices_job", worker_name="celery-market")

    try:
        # Get symbols from DB
        with conn.cursor() as cur:
            cur.execute("SELECT symbol FROM securities WHERE status='active' LIMIT 100")
            symbols = [row[0] for row in cur.fetchall()]

        if not symbols:
            symbols = EGX_KNOWN_SYMBOLS[:10]
            logger.warning("no_symbols_in_db", fallback_count=len(symbols))

        logger.info("collect_prices_start", symbol_count=len(symbols))
        prices = provider.fetch_prices(symbols)
        logger.info("collect_prices_fetched", count=len(prices))

        rows_inserted = 0
        today = date.today().isoformat()

        with conn.cursor() as cur:
            cur.execute("SELECT id FROM data_sources WHERE name=%s", (provider.name,))
            row = cur.fetchone()
            source_id = row[0] if row else None

            for price in prices:
                cur.execute(
                    """
                    INSERT INTO price_daily (
                        id, symbol, session_date, open, high, low, close, last,
                        change, change_pct, volume, turnover, trades_count,
                        source_id, quality_score, created_at
                    ) VALUES (
                        gen_random_uuid(), %s, %s, %s, %s, %s, %s, %s,
                        %s, %s, %s, %s, %s,
                        %s, %s, NOW()
                    )
                    ON CONFLICT (symbol, session_date) DO UPDATE SET
                        last = EXCLUDED.last,
                        close = EXCLUDED.close,
                        high = GREATEST(price_daily.high, EXCLUDED.high),
                        low = LEAST(price_daily.low, EXCLUDED.low),
                        volume = EXCLUDED.volume,
                        change = EXCLUDED.change,
                        change_pct = EXCLUDED.change_pct,
                        quality_score = EXCLUDED.quality_score
                    """,
                    (
                        price.symbol, price.session_date,
                        price.open, price.high, price.low, price.close, price.last,
                        price.change, price.change_pct, price.volume, price.turnover,
                        price.trades_count, source_id, price.quality_score,
                    ),
                )
                # Update last price on security
                cur.execute(
                    "UPDATE securities SET last_price_egp=%s, last_updated_at=NOW() WHERE symbol=%s",
                    (price.last, price.symbol),
                )
                rows_inserted += 1

        conn.commit()
        update_data_freshness(conn, "market_prices", "fresh")
        record_job_done(conn, job_id, "success", rows_in=len(prices), rows_out=rows_inserted)
        logger.info("collect_prices_done", rows_inserted=rows_inserted)
        return {"status": "success", "rows_inserted": rows_inserted, "source": provider.name}

    except Exception as exc:
        logger.error("collect_prices_failed", error=str(exc))
        record_job_done(conn, job_id, "failed", error=str(exc))
        raise self.retry(exc=exc, countdown=120) from exc
    finally:
        conn.close()


@celery_app.task(
    name="workers.tasks.market.collect_indices",
    bind=True,
    max_retries=3,
    queue="queue.market",
)
def collect_indices(self: Task):
    """Collect EGX index values from Yahoo Finance."""
    provider = YahooFinanceProvider()
    conn = get_db_conn()
    job_id = record_job_start(conn, "collect_indices_job", worker_name="celery-market")

    try:
        logger.info("collect_indices_start")
        indices = provider.fetch_indices()
        logger.info("collect_indices_fetched", count=len(indices))

        rows_inserted = 0
        with conn.cursor() as cur:
            cur.execute("SELECT id FROM data_sources WHERE name=%s", (provider.name,))
            row = cur.fetchone()
            source_id = row[0] if row else None

            for idx in indices:
                session_date = idx.session_date or date.today().isoformat()
                cur.execute(
                    """
                    INSERT INTO index_prices (
                        id, index_code, index_name, last_value, change, change_pct,
                        session_date, timestamp, source_id, created_at
                    ) VALUES (
                        gen_random_uuid(), %s, %s, %s, %s, %s,
                        %s, %s, %s, NOW()
                    )
                    ON CONFLICT (index_code, session_date) DO UPDATE SET
                        last_value = EXCLUDED.last_value,
                        change = EXCLUDED.change,
                        change_pct = EXCLUDED.change_pct,
                        timestamp = EXCLUDED.timestamp
                    """,
                    (
                        idx.index_code, idx.index_name, idx.last_value,
                        idx.change, idx.change_pct,
                        session_date, idx.timestamp or datetime.utcnow(),
                        source_id,
                    ),
                )
                rows_inserted += 1

        conn.commit()
        update_data_freshness(conn, "indices", "fresh")
        record_job_done(conn, job_id, "success", rows_in=len(indices), rows_out=rows_inserted)
        logger.info("collect_indices_done", rows=rows_inserted)
        return {"status": "success", "rows": rows_inserted}

    except Exception as exc:
        logger.error("collect_indices_failed", error=str(exc))
        record_job_done(conn, job_id, "failed", error=str(exc))
        raise self.retry(exc=exc, countdown=120) from exc
    finally:
        conn.close()
