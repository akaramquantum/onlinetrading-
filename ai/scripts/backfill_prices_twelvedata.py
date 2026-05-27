"""
Backfill EGX historical prices using Twelve Data (fills the gap Yahoo leaves).

Run AFTER `backfill_prices.py` (which handles all Yahoo-covered symbols).
Set TWELVE_DATA_API_KEY in .env first.

Usage:
    cd d:\\AIEGX\\ai
    .\\.venv\\Scripts\\python.exe scripts\\backfill_prices_twelvedata.py [--symbols MNHD,IRAX]
"""
from __future__ import annotations
import argparse
import os
import sys
import time

import psycopg2

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_settings  # noqa: E402
from providers.twelve_data_provider import fetch_history, get_api_key  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--years", type=int, default=5)
    parser.add_argument("--symbols", default="",
                        help="Comma-separated symbol filter. Default: symbols missing from price_daily.")
    parser.add_argument("--rate", type=float, default=8.0,
                        help="Sleep seconds between requests (free tier: 8/min limit).")
    args = parser.parse_args()

    if not get_api_key():
        print("TWELVE_DATA_API_KEY not set in .env — aborting.")
        print("Get a free key at https://twelvedata.com/ and add to .env.")
        return 1

    settings = get_settings()
    conn = psycopg2.connect(settings.database_url)

    with conn.cursor() as cur:
        if args.symbols:
            wanted = [s.strip().upper() for s in args.symbols.split(",") if s.strip()]
            cur.execute("SELECT symbol FROM securities WHERE symbol = ANY(%s) ORDER BY symbol", (wanted,))
        else:
            # Symbols in the universe that have ZERO price_daily rows
            cur.execute("""
                SELECT sec.symbol FROM securities sec
                LEFT JOIN price_daily pd ON pd.symbol = sec.symbol
                WHERE sec.status = 'active'
                GROUP BY sec.symbol
                HAVING COUNT(pd.id) = 0
                ORDER BY sec.symbol
            """)
        symbols = [r[0] for r in cur.fetchall()]

        cur.execute("SELECT id FROM data_sources WHERE name ILIKE %s LIMIT 1", ("%twelve%",))
        row = cur.fetchone()
        source_id = row[0] if row else None

    print(f"Backfilling {len(symbols)} symbols via Twelve Data ({args.years}y)...")
    ok = 0
    fail = 0
    for i, sym in enumerate(symbols, 1):
        try:
            bars = fetch_history(sym, years=args.years)
            if not bars:
                print(f"  [{i}/{len(symbols)}] {sym}: no data")
                fail += 1
                time.sleep(args.rate)
                continue
            with conn.cursor() as cur:
                for b in bars:
                    cur.execute(
                        """
                        INSERT INTO price_daily (
                            id, symbol, session_date, open, high, low, close, last,
                            volume, source_id, quality_score, created_at
                        ) VALUES (
                            gen_random_uuid(), %s, %s, %s, %s, %s, %s, %s,
                            %s, %s, 0.9, NOW()
                        )
                        ON CONFLICT (symbol, session_date) DO UPDATE SET
                            open=EXCLUDED.open, high=EXCLUDED.high, low=EXCLUDED.low,
                            close=EXCLUDED.close, last=EXCLUDED.last,
                            volume=EXCLUDED.volume, quality_score=EXCLUDED.quality_score
                        """,
                        (sym, b["date"], b["open"], b["high"], b["low"], b["close"],
                         b["close"], b["volume"], source_id),
                    )
                cur.execute(
                    "UPDATE securities SET last_price_egp=%s, last_updated_at=NOW() WHERE symbol=%s",
                    (bars[-1]["close"], sym),
                )
            conn.commit()
            print(f"  [{i}/{len(symbols)}] {sym}: {len(bars)} bars")
            ok += 1
        except Exception as exc:
            print(f"  [{i}/{len(symbols)}] {sym}: ERROR {exc}")
            fail += 1
        time.sleep(args.rate)  # respect Twelve Data free tier rate limit

    print(f"\nDone. ok={ok}, fail={fail}")
    conn.close()
    return 0 if ok > 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
