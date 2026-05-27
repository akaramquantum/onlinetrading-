"""
Mubasher.info live-price provider for EGX symbols.

Mubasher publishes EGX prices with a ~15-minute delay (same delay the Egyptian
mobile broker apps show — they all label "الأسعار متأخرة" = "Prices delayed").
This is FREE and works for the full EGX universe.

The stock page at https://www.mubasher.info/markets/EGX/stocks/{SYMBOL} is
server-rendered and includes the last price + change + change% in known CSS
classes. We scrape the HTML — no API key, no rate limit issues at ≤ 30 req/min.

Returned timestamps are Cairo session time (Africa/Cairo, UTC+2).
"""
from __future__ import annotations
import re
from datetime import datetime, timezone, timedelta
from typing import Optional, TypedDict

import httpx
import structlog

logger = structlog.get_logger()

BASE_URL = "https://www.mubasher.info/markets/EGX/stocks"
UA = ("Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 "
      "(KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
TIMEOUT = 10


class MubasherQuote(TypedDict, total=False):
    symbol: str
    last_price: float
    change: Optional[float]
    change_pct: Optional[float]
    bid: Optional[float]
    ask: Optional[float]
    volume: Optional[int]
    quote_time_cairo: Optional[str]   # "HH:MM" Cairo session clock
    source_timestamp_utc: str
    is_delayed: bool


# Pre-compiled regexes — scraped from the live page (verified 2026-05).
RE_PRICE  = re.compile(r'class="market-summary__last-price[^"]*"[^>]*>\s*([\d.,]+)\s*<')
RE_CHANGE = re.compile(r'class="market-summary__change[^"]*number[^"]*"[^>]*>\s*([\-\d.,]+)\s*<')
RE_CHGPCT = re.compile(r'class="market-summary__change-percentage[^"]*"[^>]*>\s*([\-\d.,]+)%?\s*<')
RE_TIME   = re.compile(r'market-summary__date">[^:]*:\s*([\d:]+)')  # "آخر تحديث: 11:45 ص"


def _parse_num(s: str | None) -> Optional[float]:
    if not s:
        return None
    try:
        return float(s.replace(",", "").strip())
    except ValueError:
        return None


def fetch_quote(symbol: str) -> Optional[MubasherQuote]:
    """
    Scrape the live (delayed ~15 min) quote for an EGX symbol from Mubasher.
    Returns None on any failure (network, parse, missing fields).
    """
    sym = symbol.upper().strip()
    url = f"{BASE_URL}/{sym}"
    try:
        with httpx.Client(timeout=TIMEOUT, follow_redirects=True) as client:
            r = client.get(url, headers={
                "User-Agent": UA,
                "Accept": "text/html,application/xhtml+xml",
                "Accept-Language": "en-US,en;q=0.9,ar;q=0.8",
            })
            if r.status_code != 200:
                logger.debug("mubasher_http_error", symbol=sym, status=r.status_code)
                return None
            html = r.text
    except Exception as exc:
        logger.debug("mubasher_fetch_failed", symbol=sym, error=str(exc))
        return None

    m_price = RE_PRICE.search(html)
    if not m_price:
        return None

    last = _parse_num(m_price.group(1))
    if last is None or last <= 0:
        return None

    # The HTML has two `__change` matches — the first is the absolute change.
    chg_matches = RE_CHANGE.findall(html)
    change = _parse_num(chg_matches[0]) if chg_matches else None
    m_chgpct = RE_CHGPCT.search(html)
    change_pct = _parse_num(m_chgpct.group(1)) if m_chgpct else None

    # The change/changePct on the page may not carry the sign for the abs change
    # — but the `down-icon-only` / `up-icon-only` CSS class tells us direction.
    # If the absolute change is positive but the up/down indicator says down, flip it.
    if change is not None and change > 0:
        if "down-icon-only" in html[:html.find("market-summary__last-price") + 600]:
            change = -change
    if change_pct is not None and change_pct > 0:
        if "down-icon-only" in html[:html.find("market-summary__change-percentage")]:
            change_pct = -change_pct

    m_time = RE_TIME.search(html)
    quote_time = m_time.group(1) if m_time else None

    return {
        "symbol": sym,
        "last_price": last,
        "change": change,
        "change_pct": change_pct,
        "quote_time_cairo": quote_time,
        "source_timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "is_delayed": True,
    }


def health_check() -> dict:
    try:
        q = fetch_quote("COMI")
        if q and q.get("last_price"):
            return {"status": "ok", "sample": {"symbol": q["symbol"], "last": q["last_price"], "delayed_min": "~15"}}
        return {"status": "error", "message": "COMI quote not parsed"}
    except Exception as exc:
        return {"status": "error", "message": str(exc)}


if __name__ == "__main__":
    import sys, json
    syms = sys.argv[1:] or ["ABUK", "COMI", "ETEL"]
    for s in syms:
        q = fetch_quote(s)
        print(f"\n{s}:")
        print(json.dumps(q, indent=2, ensure_ascii=False) if q else "  (no data)")
