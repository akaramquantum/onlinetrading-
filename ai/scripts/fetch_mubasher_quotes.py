"""
Mubasher live-quote sync for EGX symbols that Yahoo Finance can't reach.

Mubasher returns ONLY the current (delayed ~15 min) quote — not history.
So this script does NOT populate price_daily with history; it only writes
TODAY's bar so the dashboard shows live `lastPriceEgp` + `lastChangePct`
for symbols Yahoo doesn't carry.

For full historical coverage on those symbols, use Twelve Data
(scripts/backfill_prices_twelvedata.py).

Usage:
    cd d:\\AIEGX\\ai
    .\\.venv\\Scripts\\python.exe scripts\\fetch_mubasher_quotes.py
    .\\.venv\\Scripts\\python.exe scripts\\fetch_mubasher_quotes.py --symbols MNHD,IRAX
    .\\.venv\\Scripts\\python.exe scripts\\fetch_mubasher_quotes.py --only-missing
"""
from __future__ import annotations
import argparse
import os
import sys
import time
from datetime import date, datetime

import psycopg2

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_settings  # noqa: E402
from providers.mubasher_provider import fetch_quote  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--symbols", default="",
                        help="Comma-separated symbol filter (default: all active securities).")
    parser.add_argument("--only-missing", action="store_true",
                        help="Only fetch symbols with ZERO price_daily rows.")
    parser.add_argument("--rate", type=float, default=2.0,
                        help="Seconds between requests (be polite to mubasher.info).")
    args = parser.parse_args()

    settings = get_settings()
    conn = psycopg2.connect(settings.database_url)

    with conn.cursor() as cur:
        if args.symbols:
            wanted = [s.strip().upper() for s in args.symbols.split(",") if s.strip()]
            cur.execute("SELECT symbol FROM securities WHERE symbol = ANY(%s) ORDER BY symbol", (wanted,))
        elif args.only_missing:
            cur.execute("""
                SELECT sec.symbol FROM securities sec
                LEFT JOIN price_daily pd ON pd.symbol = sec.symbol
                WHERE sec.status = 'active'
                GROUP BY sec.symbol
                HAVING COUNT(pd.id) = 0
                ORDER BY sec.symbol
            """)
        else:
            cur.execute("SELECT symbol FROM securities WHERE status = 'active' ORDER BY symbol")
        symbols = [r[0] for r in cur.fetchall()]

        cur.execute("SELECT id FROM data_sources WHERE name ILIKE %s LIMIT 1", ("%Mubasher%",))
        row = cur.fetchone()
        source_id = row[0] if row else None
        # Auto-create the source if missing
        if not source_id:
            cur.execute(
                """
                INSERT INTO data_sources (id, name, source_type, access_method, base_url,
                                          enabled, priority, trust_score, refresh_interval_seconds,
                                          terms_note, created_at, updated_at)
                VALUES (gen_random_uuid(), %s, 'web_scrape', 'html', %s,
                        true, 2, 0.70, 900,
                        %s, NOW(), NOW())
                RETURNING id
                """,
                (
                    "Mubasher EGX (delayed)",
                    "https://www.mubasher.info/markets/EGX/stocks",
                    "Publicly accessible quotes, ~15 min delayed. No login or API key required.",
                ),
            )
            source_id = cur.fetchone()[0]
            conn.commit()

    today = date.today()
    print(f"Fetching Mubasher quotes for {len(symbols)} symbols at rate={args.rate}s/req ...")
    ok = 0
    fail = 0
    for i, sym in enumerate(symbols, 1):
        try:
            q = fetch_quote(sym)
            if not q or q.get("last_price") is None:
                print(f"  [{i:>3}/{len(symbols)}] {sym}: no data")
                fail += 1
                time.sleep(args.rate)
                continue

            last = q["last_price"]
            chg = q.get("change")
            chg_pct = q.get("change_pct")

            with conn.cursor() as cur:
                # Insert today's bar (close still NULL — that's correct: pre-close it's intraday).
                # Set `last` to the live quote so the dashboard can show it via COALESCE(close, last).
                cur.execute(
                    """
                    INSERT INTO price_daily (
                        id, symbol, session_date, last, change, change_pct,
                        source_id, quality_score, created_at
                    ) VALUES (
                        gen_random_uuid(), %s, %s, %s, %s, %s,
                        %s, 0.70, NOW()
                    )
                    ON CONFLICT (symbol, session_date) DO UPDATE SET
                        last       = EXCLUDED.last,
                        change     = COALESCE(EXCLUDED.change, price_daily.change),
                        change_pct = COALESCE(EXCLUDED.change_pct, price_daily.change_pct),
                        source_id  = EXCLUDED.source_id
                    """,
                    (sym, today, last, chg, chg_pct, source_id),
                )
                cur.execute(
                    "UPDATE securities SET last_price_egp=%s, last_updated_at=NOW() WHERE symbol=%s",
                    (last, sym),
                )
            conn.commit()
            print(f"  [{i:>3}/{len(symbols)}] {sym}: {last:>8.2f}  {chg_pct:+.2f}%" if chg_pct is not None else f"  [{i:>3}/{len(symbols)}] {sym}: {last:.2f}")
            ok += 1
        except Exception as exc:
            print(f"  [{i:>3}/{len(symbols)}] {sym}: ERROR {exc}")
            fail += 1
        time.sleep(args.rate)

    print(f"\nDone. ok={ok}, fail={fail}")
    conn.close()
    return 0 if ok > 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
