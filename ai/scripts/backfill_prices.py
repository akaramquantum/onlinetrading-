"""
One-off historical price backfill for development.
Fetches ~90 days of daily OHLCV from Yahoo Finance for every symbol in the
`securities` table and bulk-upserts into `price_daily`.

Usage:
    cd d:\\AIEGX\\ai
    .\\.venv\\Scripts\\python.exe scripts\\backfill_prices.py [--range 3mo] [--symbols COMI,ETEL]
"""
from __future__ import annotations
import argparse
import sys
import time
from datetime import datetime, date, timezone

import httpx
import psycopg2

# Ensure the ai folder is on sys.path when run from the scripts subdir.
import os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from config import get_settings  # noqa: E402

YAHOO_BASE = "https://query1.finance.yahoo.com"
HEADERS = {"User-Agent": "Mozilla/5.0 (EGX Portal Backfill/1.0)"}


def fetch_history(yahoo_symbol: str, range_str: str = "3mo") -> list[dict]:
    """Returns a list of bar dicts: {date, open, high, low, close, volume}."""
    url = f"{YAHOO_BASE}/v8/finance/chart/{yahoo_symbol}"
    params = {"interval": "1d", "range": range_str, "includePrePost": "false"}
    with httpx.Client(timeout=15) as client:
        resp = client.get(url, params=params, headers=HEADERS)
        resp.raise_for_status()
        data = resp.json()

    result = (data.get("chart") or {}).get("result") or []
    if not result:
        return []
    res = result[0]
    timestamps = res.get("timestamp") or []
    q = ((res.get("indicators") or {}).get("quote") or [{}])[0]
    opens = q.get("open") or []
    highs = q.get("high") or []
    lows = q.get("low") or []
    closes = q.get("close") or []
    volumes = q.get("volume") or []

    bars: list[dict] = []
    for i, ts in enumerate(timestamps):
        c = closes[i] if i < len(closes) else None
        if c is None:
            continue  # skip incomplete bars
        bars.append({
            "date": datetime.fromtimestamp(ts, tz=timezone.utc).date(),
            "open": opens[i] if i < len(opens) else None,
            "high": highs[i] if i < len(highs) else None,
            "low":  lows[i] if i < len(lows) else None,
            "close": c,
            "volume": int(volumes[i]) if i < len(volumes) and volumes[i] is not None else None,
        })
    return bars


def upsert_bars(conn, symbol: str, bars: list[dict], source_id: str | None) -> int:
    if not bars:
        return 0
    inserted = 0
    with conn.cursor() as cur:
        for b in bars:
            prev = None  # let downstream compute change vs previous close if needed
            cur.execute(
                """
                INSERT INTO price_daily (
                    id, symbol, session_date, open, high, low, close, last,
                    volume, source_id, quality_score, created_at
                ) VALUES (
                    gen_random_uuid(), %s, %s, %s, %s, %s, %s, %s,
                    %s, %s, 0.75, NOW()
                )
                ON CONFLICT (symbol, session_date) DO UPDATE SET
                    open = EXCLUDED.open,
                    high = EXCLUDED.high,
                    low  = EXCLUDED.low,
                    close = EXCLUDED.close,
                    last  = EXCLUDED.last,
                    volume = EXCLUDED.volume,
                    quality_score = EXCLUDED.quality_score
                """,
                (
                    symbol, b["date"], b["open"], b["high"], b["low"], b["close"],
                    b["close"], b["volume"], source_id,
                ),
            )
            inserted += 1
    conn.commit()

    # Update last_price + last_updated_at on the security
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE securities SET last_price_egp=%s, last_updated_at=NOW() WHERE symbol=%s",
            (bars[-1]["close"], symbol),
        )
    conn.commit()
    return inserted


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--range", default="3mo",
                        help="Yahoo range string: 1mo, 3mo, 6mo, 1y, 2y, 5y (default 3mo)")
    parser.add_argument("--symbols", default="",
                        help="Comma-separated symbol filter (default: all securities)")
    parser.add_argument("--rate", type=float, default=0.25,
                        help="Sleep seconds between requests (default 0.25)")
    args = parser.parse_args()

    settings = get_settings()
    conn = psycopg2.connect(settings.database_url)

    with conn.cursor() as cur:
        cur.execute("SELECT id FROM data_sources WHERE name LIKE %s LIMIT 1", ("Yahoo%",))
        row = cur.fetchone()
        source_id = row[0] if row else None

        if args.symbols:
            wanted = [s.strip().upper() for s in args.symbols.split(",") if s.strip()]
            cur.execute("SELECT symbol FROM securities WHERE symbol = ANY(%s) ORDER BY symbol", (wanted,))
        else:
            cur.execute("SELECT symbol FROM securities WHERE status='active' ORDER BY symbol")
        symbols = [r[0] for r in cur.fetchall()]

    print(f"Backfilling {len(symbols)} symbols with range={args.range} ...")
    total_bars = 0
    ok = 0
    failed: list[str] = []
    for i, sym in enumerate(symbols, 1):
        ysym = sym if sym.endswith(".CA") else f"{sym}.CA"
        try:
            bars = fetch_history(ysym, args.range)
            n = upsert_bars(conn, sym, bars, source_id)
            total_bars += n
            ok += 1
            print(f"  [{i:>2}/{len(symbols)}] {sym:<6} → {n} bars")
        except Exception as exc:
            failed.append(sym)
            print(f"  [{i:>2}/{len(symbols)}] {sym:<6} FAIL: {exc}")
        time.sleep(args.rate)

    print(f"\nDone. ok={ok}, failed={len(failed)}, total_bars={total_bars}")
    if failed:
        print(f"Failed symbols: {', '.join(failed)}")
    conn.close()
    return 0 if ok > 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
