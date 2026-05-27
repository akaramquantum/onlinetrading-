"""
Twelve Data API provider — fills the gap Yahoo Finance leaves on EGX.

Twelve Data (https://twelvedata.com/) covers all EGX-listed equities including
the small caps Yahoo misses. The free tier gives 800 requests/day which is
enough for daily refresh of ~150 EGX symbols once per session.

Activate by setting in `.env`:

    TWELVE_DATA_API_KEY=your_key_here

Then run:
    python scripts/backfill_prices_twelvedata.py
"""
from __future__ import annotations
import os
from datetime import datetime, date
from typing import Optional

import httpx
import structlog

logger = structlog.get_logger()

BASE_URL = "https://api.twelvedata.com"


def get_api_key() -> Optional[str]:
    key = os.environ.get("TWELVE_DATA_API_KEY", "").strip()
    return key or None


def fetch_history(symbol: str, years: int = 5) -> list[dict]:
    """
    Fetch daily OHLCV history from Twelve Data.

    EGX symbols on Twelve Data use the `:EGX` exchange suffix
    (e.g. `COMI:EGX`, `ETEL:EGX`).
    """
    key = get_api_key()
    if not key:
        return []

    sym = symbol.upper()
    if ':' not in sym:
        sym = f"{sym}:EGX"

    start = date(date.today().year - years, 1, 1)
    params = {
        "symbol": sym,
        "interval": "1day",
        "start_date": start.isoformat(),
        "end_date": date.today().isoformat(),
        "format": "JSON",
        "apikey": key,
    }

    try:
        with httpx.Client(timeout=15) as client:
            resp = client.get(f"{BASE_URL}/time_series", params=params)
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.warning("twelvedata_fetch_failed", symbol=symbol, error=str(exc))
        return []

    if data.get("status") == "error":
        logger.debug("twelvedata_error", symbol=symbol, message=data.get("message"))
        return []

    values = data.get("values") or []
    bars: list[dict] = []
    for v in values:
        try:
            bars.append({
                "date":   datetime.strptime(v["datetime"], "%Y-%m-%d").date(),
                "open":   float(v["open"]),
                "high":   float(v["high"]),
                "low":    float(v["low"]),
                "close":  float(v["close"]),
                "volume": int(float(v["volume"])) if v.get("volume") else None,
            })
        except (KeyError, ValueError):
            continue
    bars.reverse()  # Twelve Data returns newest first; we want oldest first
    return bars


def fetch_quote(symbol: str) -> Optional[dict]:
    """Real-time/delayed quote."""
    key = get_api_key()
    if not key:
        return None

    sym = symbol.upper()
    if ':' not in sym:
        sym = f"{sym}:EGX"

    try:
        with httpx.Client(timeout=10) as client:
            resp = client.get(f"{BASE_URL}/quote", params={"symbol": sym, "apikey": key})
            resp.raise_for_status()
            data = resp.json()
    except Exception as exc:
        logger.warning("twelvedata_quote_failed", symbol=symbol, error=str(exc))
        return None

    if data.get("status") == "error":
        return None

    return {
        "symbol":      data.get("symbol"),
        "close":       float(data["close"]) if data.get("close") else None,
        "open":        float(data["open"])  if data.get("open")  else None,
        "high":        float(data["high"])  if data.get("high")  else None,
        "low":         float(data["low"])   if data.get("low")   else None,
        "volume":      int(float(data["volume"])) if data.get("volume") else None,
        "change":      float(data["change"]) if data.get("change") else None,
        "change_pct":  float(data["percent_change"]) if data.get("percent_change") else None,
        "timestamp":   data.get("timestamp"),
    }


def health_check() -> dict:
    key = get_api_key()
    if not key:
        return {"status": "not_configured", "message": "TWELVE_DATA_API_KEY not set in .env"}
    quote = fetch_quote("COMI")
    if quote and quote.get("close"):
        return {"status": "ok", "sample_quote": quote}
    return {"status": "error", "message": "API key present but COMI:EGX quote failed"}
