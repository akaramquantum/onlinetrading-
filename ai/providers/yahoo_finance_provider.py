"""
Yahoo Finance adapter for EGX market data.

Uses the undocumented Yahoo Finance v7/v8 API (no auth required).
EGX symbols on Yahoo Finance use .CA suffix: e.g., COMI.CA, HRHO.CA

IMPORTANT: This is a fallback/secondary source. Yahoo Finance data may be delayed
15-20 minutes and accuracy is not guaranteed. Use only for non-commercial decision support.
Terms: https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apiforydn/index.html
"""

import httpx
from datetime import datetime, date
from typing import Optional
import structlog
import time

from .base_provider import (
    BaseMarketProvider, SecurityRecord, PriceRecord, IndexRecord, ProviderHealthResult
)

logger = structlog.get_logger()

# Known EGX30 component symbols on Yahoo Finance (.CA format)
EGX_KNOWN_SYMBOLS = [
    "COMI", "EKHO", "HRHO", "ETEL", "ORWE", "SWDY", "ESRS", "PHDC",
    "MNHD", "OCDI", "SPMD", "IRAX", "JUFO", "CIEB", "AMOC", "ABUK",
    "EAST", "SUGR", "BICO", "FWRY", "MASR", "MCGE", "NCGB", "NILE",
    "SKPC", "TMGH", "TORA", "UNIT", "UEGC", "ALCN",
]

EGX_INDICES = {
    "EGX30": "^CASE30",
    "EGX70": "^EGX70",
    "EGX100": "^EGX100",
}


class YahooFinanceProvider(BaseMarketProvider):
    name = "Yahoo Finance (EGX)"
    provider_type = "market_prices"
    supports_delayed = True
    supports_historical = True
    supports_indices = True

    BASE_URL = "https://query1.finance.yahoo.com"
    TIMEOUT = 10

    def _yahoo_symbol(self, symbol: str) -> str:
        """Convert EGX symbol to Yahoo Finance format."""
        if symbol.endswith(".CA"):
            return symbol
        return f"{symbol}.CA"

    def fetch_securities(self) -> list[SecurityRecord]:
        """
        Yahoo Finance doesn't provide a securities list API.
        Returns known EGX symbols as basic records.
        A proper securities list should come from the EGX website.
        """
        records = []
        for sym in EGX_KNOWN_SYMBOLS:
            records.append(SecurityRecord(
                symbol=sym,
                company_name_en=sym,
                company_name_ar=sym,
                market="EGX",
                currency="EGP",
                status="active",
            ))
        return records

    def fetch_prices(self, symbols: list[str], session_date: Optional[str] = None) -> list[PriceRecord]:
        """Fetch latest price data for EGX symbols via Yahoo Finance."""
        records = []
        today = session_date or date.today().isoformat()

        for symbol in symbols:
            yahoo_sym = self._yahoo_symbol(symbol)
            try:
                price_rec = self._fetch_single_price(symbol, yahoo_sym, today)
                if price_rec:
                    records.append(price_rec)
                time.sleep(0.1)  # polite rate limiting
            except Exception as exc:
                logger.warning("yahoo_price_fetch_failed", symbol=symbol, error=str(exc))

        return records

    def _fetch_single_price(self, symbol: str, yahoo_symbol: str, session_date: str) -> Optional[PriceRecord]:
        url = f"{self.BASE_URL}/v8/finance/chart/{yahoo_symbol}"
        params = {"interval": "1d", "range": "1d", "includePrePost": "false"}
        headers = {"User-Agent": "Mozilla/5.0 (EGX Portal Market Data Collector/1.0)"}

        with httpx.Client(timeout=self.TIMEOUT) as client:
            resp = client.get(url, params=params, headers=headers)
            resp.raise_for_status()
            data = resp.json()

        result = data.get("chart", {}).get("result", [])
        if not result:
            return None

        meta = result[0].get("meta", {})
        quote = result[0].get("indicators", {}).get("quote", [{}])[0]

        prev_close = meta.get("chartPreviousClose") or meta.get("regularMarketPreviousClose")
        last_price = meta.get("regularMarketPrice")
        if not last_price:
            return None

        change = None
        change_pct = None
        if prev_close and prev_close > 0:
            change = round(last_price - prev_close, 4)
            change_pct = round((change / prev_close) * 100, 4)

        opens = quote.get("open", [None])
        highs = quote.get("high", [None])
        lows = quote.get("low", [None])
        closes = quote.get("close", [None])
        volumes = quote.get("volume", [None])

        return PriceRecord(
            symbol=symbol,
            session_date=session_date,
            open=opens[-1] if opens else None,
            high=highs[-1] if highs else None,
            low=lows[-1] if lows else None,
            close=closes[-1] if closes else None,
            last=last_price,
            change=change,
            change_pct=change_pct,
            volume=volumes[-1] if volumes else meta.get("regularMarketVolume"),
            source_name=self.name,
            quality_score=0.75,  # delayed data, lower quality score
        )

    def fetch_indices(self) -> list[IndexRecord]:
        """Fetch EGX index values from Yahoo Finance."""
        records = []
        today = date.today().isoformat()

        for index_name, yahoo_sym in EGX_INDICES.items():
            try:
                url = f"{self.BASE_URL}/v8/finance/chart/{yahoo_sym}"
                params = {"interval": "1d", "range": "1d"}
                headers = {"User-Agent": "Mozilla/5.0 (EGX Portal/1.0)"}

                with httpx.Client(timeout=self.TIMEOUT) as client:
                    resp = client.get(url, params=params, headers=headers)
                    resp.raise_for_status()
                    data = resp.json()

                result = data.get("chart", {}).get("result", [])
                if not result:
                    continue

                meta = result[0].get("meta", {})
                last_value = meta.get("regularMarketPrice")
                if not last_value:
                    continue

                prev_close = meta.get("chartPreviousClose") or meta.get("regularMarketPreviousClose")
                change = None
                change_pct = None
                if prev_close and prev_close > 0:
                    change = round(last_value - prev_close, 2)
                    change_pct = round((change / prev_close) * 100, 4)

                records.append(IndexRecord(
                    index_code=index_name,
                    index_name=f"EGX {index_name.replace('EGX', '')} Index",
                    last_value=last_value,
                    change=change,
                    change_pct=change_pct,
                    session_date=today,
                    timestamp=datetime.utcnow(),
                    source_name=self.name,
                ))
                time.sleep(0.2)
            except Exception as exc:
                logger.warning("yahoo_index_fetch_failed", index=index_name, error=str(exc))

        return records

    def health_check(self) -> ProviderHealthResult:
        """Ping Yahoo Finance API with a known EGX symbol."""
        start = time.monotonic()
        try:
            url = f"{self.BASE_URL}/v8/finance/chart/COMI.CA"
            headers = {"User-Agent": "Mozilla/5.0 (EGX Portal/1.0)"}
            with httpx.Client(timeout=5) as client:
                resp = client.get(url, headers=headers, params={"interval": "1d", "range": "1d"})
                resp.raise_for_status()
            latency = int((time.monotonic() - start) * 1000)
            return ProviderHealthResult(name=self.name, status="ok", latency_ms=latency)
        except Exception as exc:
            latency = int((time.monotonic() - start) * 1000)
            return ProviderHealthResult(name=self.name, status="error", latency_ms=latency, message=str(exc))
