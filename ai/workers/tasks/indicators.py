"""
Technical indicator calculation task.
Runs on queue.market after price data is available.
"""

import structlog
from datetime import date, timedelta
from celery import Task
from workers.celery_app import celery_app
from analytics.technical_indicators import calculate, PriceBar
from config import get_settings
import psycopg2

logger = structlog.get_logger()


def get_db_conn():
    settings = get_settings()
    return psycopg2.connect(settings.database_url)


def record_job_start(conn, job_type: str) -> str:
    import uuid
    job_id = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO background_jobs (id, job_type, status, started_at, retry_count, worker_name, created_at) "
            "VALUES (%s, %s, 'running', NOW(), 0, %s, NOW())",
            (job_id, job_type, "celery-indicators"),
        )
    conn.commit()
    return job_id


def record_job_done(conn, job_id: str, status: str, rows_out: int = 0, error: str = None):
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE background_jobs SET status=%s, completed_at=NOW(), "
            "duration_ms=EXTRACT(EPOCH FROM (NOW()-started_at))*1000, "
            "rows_out=%s, errors=%s WHERE id=%s",
            (status, rows_out, error, job_id),
        )
    conn.commit()


@celery_app.task(
    name="workers.tasks.indicators.calculate_indicators",
    bind=True,
    max_retries=2,
    queue="queue.market",
)
def calculate_indicators(self: Task, symbol: str = None):
    """
    Calculate technical indicators for one symbol or all active symbols.
    Reads last 250 trading days of price_daily data.
    """
    conn = get_db_conn()
    job_id = record_job_start(conn, "calculate_indicators_job")

    try:
        with conn.cursor() as cur:
            if symbol:
                cur.execute(
                    "SELECT symbol FROM securities WHERE symbol=%s AND status='active'",
                    (symbol.upper(),),
                )
            else:
                cur.execute("SELECT symbol FROM securities WHERE status='active'")
            symbols = [row[0] for row in cur.fetchall()]

        logger.info("calculate_indicators_start", symbol_count=len(symbols))
        rows_written = 0

        for sym in symbols:
            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        SELECT session_date, open, high, low, close, volume
                        FROM price_daily
                        WHERE symbol=%s AND close IS NOT NULL
                        ORDER BY session_date ASC
                        LIMIT 250
                        """,
                        (sym,),
                    )
                    rows = cur.fetchall()

                if len(rows) < 10:
                    logger.debug("skip_symbol_insufficient_data", symbol=sym, rows=len(rows))
                    continue

                bars = [
                    PriceBar(
                        date=str(r[0]),
                        open=float(r[1] or 0),
                        high=float(r[2] or 0),
                        low=float(r[3] or 0),
                        close=float(r[4]),
                        volume=int(r[5] or 0),
                    )
                    for r in rows
                ]

                result = calculate(sym, bars)
                today = bars[-1].date

                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO technical_indicators (
                            id, symbol, session_date, calculated_at,
                            ma20, ma50, ma200, ema12, ema26,
                            rsi14,
                            macd_line, macd_signal, macd_histogram,
                            bb_upper, bb_middle, bb_lower, bb_width,
                            atr14,
                            vol_spike, vol_spike_ratio, avg_vol20,
                            support1, resistance1,
                            trend_short, trend_medium, trend_long,
                            technical_score, signal_label,
                            data_points_used, warnings, created_at
                        ) VALUES (
                            gen_random_uuid(), %s, %s, NOW(),
                            %s, %s, %s, %s, %s,
                            %s,
                            %s, %s, %s,
                            %s, %s, %s, %s,
                            %s,
                            %s, %s, %s,
                            %s, %s,
                            %s, %s, %s,
                            %s, %s,
                            %s, %s, NOW()
                        )
                        ON CONFLICT (symbol, session_date) DO UPDATE SET
                            calculated_at = NOW(),
                            ma20 = EXCLUDED.ma20, ma50 = EXCLUDED.ma50, ma200 = EXCLUDED.ma200,
                            ema12 = EXCLUDED.ema12, ema26 = EXCLUDED.ema26,
                            rsi14 = EXCLUDED.rsi14,
                            macd_line = EXCLUDED.macd_line, macd_signal = EXCLUDED.macd_signal,
                            macd_histogram = EXCLUDED.macd_histogram,
                            bb_upper = EXCLUDED.bb_upper, bb_middle = EXCLUDED.bb_middle,
                            bb_lower = EXCLUDED.bb_lower, bb_width = EXCLUDED.bb_width,
                            atr14 = EXCLUDED.atr14,
                            vol_spike = EXCLUDED.vol_spike,
                            vol_spike_ratio = EXCLUDED.vol_spike_ratio,
                            avg_vol20 = EXCLUDED.avg_vol20,
                            support1 = EXCLUDED.support1, resistance1 = EXCLUDED.resistance1,
                            trend_short = EXCLUDED.trend_short, trend_medium = EXCLUDED.trend_medium,
                            trend_long = EXCLUDED.trend_long,
                            technical_score = EXCLUDED.technical_score,
                            signal_label = EXCLUDED.signal_label,
                            data_points_used = EXCLUDED.data_points_used,
                            warnings = EXCLUDED.warnings
                        """,
                        (
                            sym, today,
                            result.ma20, result.ma50, result.ma200, result.ema12, result.ema26,
                            result.rsi14,
                            result.macd_line, result.macd_signal, result.macd_histogram,
                            result.bb_upper, result.bb_middle, result.bb_lower, result.bb_width,
                            result.atr14,
                            result.vol_spike, result.vol_spike_ratio, result.avg_vol20,
                            result.support1, result.resistance1,
                            result.trend_short, result.trend_medium, result.trend_long,
                            result.technical_score, result.signal_label,
                            result.data_points_used, result.warnings,
                        ),
                    )
                conn.commit()
                rows_written += 1
                logger.debug("indicator_written", symbol=sym, score=result.technical_score)

            except Exception as sym_exc:
                logger.warning("indicator_symbol_failed", symbol=sym, error=str(sym_exc))
                conn.rollback()
                continue

        # Update data freshness
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO data_freshness (id, category, status, last_updated_at, updated_at)
                VALUES (gen_random_uuid(), 'technical_indicators', 'fresh', NOW(), NOW())
                ON CONFLICT (category) DO UPDATE
                SET status='fresh', last_updated_at=NOW(), updated_at=NOW()
                """,
            )
        conn.commit()

        record_job_done(conn, job_id, "success", rows_out=rows_written)
        logger.info("calculate_indicators_done", symbols_processed=rows_written)
        return {"status": "success", "symbols_processed": rows_written}

    except Exception as exc:
        logger.error("calculate_indicators_failed", error=str(exc))
        record_job_done(conn, job_id, "failed", error=str(exc))
        raise self.retry(exc=exc, countdown=120) from exc
    finally:
        conn.close()
