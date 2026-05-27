"""
Symbol matcher: maps article text → EGX symbols.

Strategy:
1. Direct ticker match: find 4-letter uppercase sequences matching known symbols
2. Company name match: Arabic and English company name → symbol lookup
3. ISIN match: if ISIN mentioned
4. Alias table: common aliases and brand names

All lookups are loaded from the DB securities table at startup and cached.
"""

import re
import psycopg2
import structlog
from typing import Optional
from dataclasses import dataclass

logger = structlog.get_logger()


@dataclass
class MatchResult:
    symbol: str
    match_method: str
    confidence: float


class SymbolMatcher:
    def __init__(self, database_url: str):
        self.database_url = database_url
        self._ticker_set: set[str] = set()
        self._name_en_map: dict[str, str] = {}
        self._name_ar_map: dict[str, str] = {}
        self._isin_map: dict[str, str] = {}
        self._loaded = False

    def load_from_db(self):
        """Load securities from DB into memory for fast matching."""
        try:
            conn = psycopg2.connect(self.database_url)
            with conn.cursor() as cur:
                cur.execute("""
                    SELECT symbol, company_name_en, company_name_ar, isin
                    FROM securities WHERE status = 'active'
                """)
                for row in cur.fetchall():
                    symbol, name_en, name_ar, isin = row
                    self._ticker_set.add(symbol)
                    if name_en:
                        self._name_en_map[name_en.lower()] = symbol
                        # also add first word for partial match
                        first_word = name_en.split()[0].lower() if name_en else ""
                        if len(first_word) > 3:
                            self._name_en_map[first_word] = symbol
                    if name_ar:
                        self._name_ar_map[name_ar] = symbol
                    if isin:
                        self._isin_map[isin] = symbol
            conn.close()
            self._loaded = True
            logger.info("symbol_matcher_loaded",
                        tickers=len(self._ticker_set),
                        names_en=len(self._name_en_map),
                        names_ar=len(self._name_ar_map))
        except Exception as exc:
            logger.error("symbol_matcher_load_failed", error=str(exc))

    def match_text(self, text: str) -> list[MatchResult]:
        """Find all EGX symbols mentioned in a text."""
        if not self._loaded:
            self.load_from_db()

        results: list[MatchResult] = []
        seen: set[str] = set()

        # 1. Direct ticker pattern match: 2-5 uppercase letters
        ticker_pattern = re.compile(r'\b([A-Z]{2,5})\b')
        for match in ticker_pattern.finditer(text):
            candidate = match.group(1)
            if candidate in self._ticker_set and candidate not in seen:
                results.append(MatchResult(candidate, "ticker_pattern", 0.95))
                seen.add(candidate)

        # 2. English name match (case-insensitive)
        text_lower = text.lower()
        for name_key, symbol in self._name_en_map.items():
            if symbol not in seen and name_key in text_lower and len(name_key) > 4:
                results.append(MatchResult(symbol, "name_en", 0.80))
                seen.add(symbol)

        # 3. Arabic name match
        for name_ar, symbol in self._name_ar_map.items():
            if symbol not in seen and name_ar and name_ar in text:
                results.append(MatchResult(symbol, "name_ar", 0.85))
                seen.add(symbol)

        # 4. ISIN match
        isin_pattern = re.compile(r'EGS\w{9}', re.IGNORECASE)
        for match in isin_pattern.finditer(text):
            isin = match.group(0).upper()
            if isin in self._isin_map and self._isin_map[isin] not in seen:
                symbol = self._isin_map[isin]
                results.append(MatchResult(symbol, "isin", 0.99))
                seen.add(symbol)

        return results

    def match_title(self, title: str) -> list[MatchResult]:
        """Match symbols from article title — higher confidence than body."""
        results = self.match_text(title)
        # Boost confidence for title matches
        return [MatchResult(r.symbol, r.match_method + "_title", min(r.confidence + 0.05, 1.0))
                for r in results]


# Module-level singleton — loaded lazily
_matcher_instance: Optional[SymbolMatcher] = None


def get_matcher(database_url: str) -> SymbolMatcher:
    global _matcher_instance
    if _matcher_instance is None:
        _matcher_instance = SymbolMatcher(database_url)
        _matcher_instance.load_from_db()
    return _matcher_instance
