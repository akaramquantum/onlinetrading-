"""
Backtesting Celery task.
Fetches price history from DB, runs strategy, saves results.
"""
import logging
from datetime import datetime, date
from typing import Optional, Dict, Any

from celery import shared_task

logger = logging.getLogger(__name__)


@shared_task(name="workers.tasks.backtesting.run_backtest_task", queue="queue.ai")
def run_backtest_task(run_id: str):
    """
    Execute a backtest run that was created via the API.
    Reads backtest_runs record, fetches price data, runs strategy, saves results.
    """
    from config import get_settings
    import psycopg2
    import psycopg2.extras
    import json
    from backtesting.engine import Bar, run_backtest

    settings = get_settings()
    conn = psycopg2.connect(settings.database_url)
    cur = conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor)
    started_at = datetime.utcnow()

    try:
        # Load the run record
        cur.execute("SELECT * FROM backtest_runs WHERE id = %s", (run_id,))
        run = cur.fetchone()
        if not run:
            logger.error("Backtest run not found: %s", run_id)
            return

        # Mark as running
        cur.execute(
            "UPDATE backtest_runs SET status='running', started_at=NOW() WHERE id=%s",
            (run_id,)
        )
        conn.commit()

        symbol = run["symbol"].upper()
        strategy = run["strategy"]
        params = run["strategy_params"] if isinstance(run["strategy_params"], dict) else json.loads(run["strategy_params"])
        date_from = run["date_from"]
        date_to = run["date_to"]

        # Fetch price bars
        cur.execute("""
            SELECT session_date, open, high, low, close, volume::bigint
            FROM price_daily
            WHERE symbol = %s AND session_date >= %s AND session_date <= %s
              AND close IS NOT NULL
            ORDER BY session_date ASC
        """, (symbol, date_from, date_to))
        rows = cur.fetchall()

        if len(rows) < 30:
            raise ValueError(f"Insufficient price data: {len(rows)} bars (need >=30)")

        bars = [
            Bar(
                date=r["session_date"],
                open=float(r["open"] or r["close"]),
                high=float(r["high"] or r["close"]),
                low=float(r["low"] or r["close"]),
                close=float(r["close"]),
                volume=int(r["volume"] or 0),
            )
            for r in rows
        ]

        # For vol_disclosure strategy: inject disclosure data into params
        if strategy == "vol_disclosure":
            cur.execute("""
                SELECT published_at::date as published_at, impact_score, is_official
                FROM disclosures
                WHERE symbol = %s AND published_at >= %s AND published_at <= %s
            """, (symbol, date_from, date_to))
            disc_rows = cur.fetchall()
            params["disclosures"] = [
                {
                    "published_at": str(r["published_at"]),
                    "impact_score": float(r["impact_score"] or 0.5),
                    "is_official": bool(r["is_official"]),
                }
                for r in disc_rows
            ]

        metrics, signals = run_backtest(bars, strategy, params)

        # Save BacktestResult
        cur.execute("""
            INSERT INTO backtest_results (
                run_id, symbol, strategy,
                total_trades, winning_trades, losing_trades, win_rate,
                total_return_pct, annualized_return, avg_win_pct, avg_loss_pct,
                profit_factor, max_drawdown_pct, sharpe_ratio, max_consec_losses,
                start_price, end_price, buy_hold_return, disclaimer, created_at
            ) VALUES (
                %s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,NOW()
            )
            ON CONFLICT (run_id) DO UPDATE SET
                total_trades=EXCLUDED.total_trades,
                winning_trades=EXCLUDED.winning_trades,
                losing_trades=EXCLUDED.losing_trades,
                win_rate=EXCLUDED.win_rate,
                total_return_pct=EXCLUDED.total_return_pct,
                annualized_return=EXCLUDED.annualized_return,
                avg_win_pct=EXCLUDED.avg_win_pct,
                avg_loss_pct=EXCLUDED.avg_loss_pct,
                profit_factor=EXCLUDED.profit_factor,
                max_drawdown_pct=EXCLUDED.max_drawdown_pct,
                sharpe_ratio=EXCLUDED.sharpe_ratio,
                max_consec_losses=EXCLUDED.max_consec_losses,
                start_price=EXCLUDED.start_price,
                end_price=EXCLUDED.end_price,
                buy_hold_return=EXCLUDED.buy_hold_return
        """, (
            run_id, symbol, strategy,
            metrics.total_trades, metrics.winning_trades, metrics.losing_trades,
            metrics.win_rate, metrics.total_return_pct, metrics.annualized_return,
            metrics.avg_win_pct, metrics.avg_loss_pct, metrics.profit_factor,
            metrics.max_drawdown_pct, metrics.sharpe_ratio, metrics.max_consec_losses,
            metrics.start_price, metrics.end_price, metrics.buy_hold_return,
            metrics.disclaimer,
        ))

        # Save signals
        for sig in signals:
            cur.execute("""
                INSERT INTO backtest_signals (
                    run_id, symbol, signal_date, signal_type, price,
                    quantity, reason_code, reason_text, pnl_pct, created_at
                ) VALUES (%s,%s,%s,%s,%s,1.0,%s,%s,%s,NOW())
                ON CONFLICT DO NOTHING
            """, (
                run_id, symbol, sig.signal_date, sig.signal_type, sig.price,
                sig.reason_code, sig.reason_text, sig.pnl_pct,
            ))

        duration_ms = int((datetime.utcnow() - started_at).total_seconds() * 1000)
        cur.execute("""
            UPDATE backtest_runs SET
                status='completed', completed_at=NOW(),
                duration_ms=%s, bars_used=%s
            WHERE id=%s
        """, (duration_ms, metrics.bars_used, run_id))
        conn.commit()

        logger.info(
            "backtest_done run_id=%s symbol=%s strategy=%s trades=%d winrate=%.1f%%",
            run_id, symbol, strategy, metrics.total_trades, metrics.win_rate * 100,
        )

    except Exception as exc:
        conn.rollback()
        logger.error("backtest_failed run_id=%s error=%s", run_id, exc)
        try:
            cur.execute(
                "UPDATE backtest_runs SET status='failed', errors=%s, completed_at=NOW() WHERE id=%s",
                (str(exc), run_id)
            )
            conn.commit()
        except Exception:
            pass
    finally:
        cur.close()
        conn.close()
