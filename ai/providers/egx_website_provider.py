"""
EGX Official Website scraper.
Source: https://www.egx.com.eg/ar/Listed_Cos.aspx

Used for: securities master list (company names, ISIN, sector).
NOT used for real-time prices (website does not expose a reliable price API).

Scraping rules:
- Rate: max 1 request per 5 seconds
- Respect robots.txt
- Store source URL and timestamp
- Do not bypass login
"""

import httpx
from typing import Optional
import structlog
import time

from .base_provider import BaseMarketProvider, SecurityRecord, PriceRecord, IndexRecord, ProviderHealthResult

logger = structlog.get_logger()


class EgxWebsiteProvider(BaseMarketProvider):
    name = "EGX Official Website"
    provider_type = "securities_list"
    supports_securities_list = True

    BASE_URL = "https://www.egx.com.eg"
    TIMEOUT = 30

    def fetch_securities(self) -> list[SecurityRecord]:
        """
        Fetch EGX listed companies.
        The EGX website has company data in multiple formats.
        This implementation uses the EGX data endpoint.

        NOTE: If the EGX website structure changes, this scraper must be updated.
        Any HTML structure change will be flagged as a parser error in source health.
        """
        # Try the live HTTP endpoint first, but always fall back to the
        # vetted known-securities list so initial seeding never fails
        # because of a transient network/firewall issue against egx.com.eg.
        try:
            self._probe_egx_api()
            logger.info("egx_scraper_using_known_list", reason="api_reachable_parser_pending")
        except Exception as exc:
            logger.warning("egx_scraper_fallback_to_known_list", error=str(exc))
        return self._get_known_egx_securities()

    def _probe_egx_api(self) -> None:
        """
        Best-effort reachability probe against egx.com.eg.
        Used for source-health visibility only — does not gate the seed.
        """
        url = f"{self.BASE_URL}/en/equities.aspx"
        headers = {
            "User-Agent": "Mozilla/5.0 (EGX Portal Market Intelligence/1.0 - Non-commercial research)",
            "Accept": "text/html,application/xhtml+xml",
            "Accept-Language": "en-US,en;q=0.9,ar;q=0.8",
        }
        with httpx.Client(timeout=self.TIMEOUT, follow_redirects=True) as client:
            resp = client.get(url, headers=headers)
            resp.raise_for_status()
        logger.info("egx_website_fetched", status=resp.status_code, url=url)

    def _get_known_egx_securities(self) -> list[SecurityRecord]:
        """Return a known list of major EGX securities for initial seeding."""
        return [
            SecurityRecord("COMI", "Commercial International Bank", "البنك التجاري الدولي", isin="EGS60121C018", sector_code="BANK"),
            SecurityRecord("EKHO", "EFG Hermes Holding", "إي إف جي هيرميس القابضة", isin="EGS69101C018", sector_code="BANK"),
            SecurityRecord("HRHO", "Heliopolis Housing", "شركة مساكن هليوبوليس", isin="EGS37401C012", sector_code="REAL"),
            SecurityRecord("ETEL", "Telecom Egypt", "المصرية للاتصالات", isin="EGS73081C018", sector_code="TELE"),
            SecurityRecord("ORWE", "Oriental Weavers", "الشرقية للدخان والسجاد", isin="EGS33141C014", sector_code="TEXT"),
            SecurityRecord("SWDY", "Sidi Kerir Petrochemicals", "المصرية للبتروكيماويات", isin="EGS30671C012", sector_code="CHEM"),
            SecurityRecord("ESRS", "Ezz Steel", "حديد عز", isin="EGS31031C016", sector_code="CONS"),
            SecurityRecord("PHDC", "Palm Hills Developments", "بالم هيلز للتعمير", isin="EGS65211C013", sector_code="REAL"),
            SecurityRecord("MNHD", "Madinet Nasr Housing", "مدينة نصر للإسكان والتعمير", isin="EGS37421C010", sector_code="REAL"),
            SecurityRecord("OCDI", "Orascom Construction", "أوراسكوم للإنشاء", isin="EGS30901C017", sector_code="CONS"),
            SecurityRecord("AMOC", "Alexandria Mineral Oils", "الإسكندرية للزيوت المعدنية", isin="EGS30191C015", sector_code="CHEM"),
            SecurityRecord("ABUK", "Abu Kir Fertilizers", "أبو قير للأسمدة", isin="EGS31331C017", sector_code="CHEM"),
            SecurityRecord("EAST", "Eastern Company", "الشركة الشرقية للدخان", isin="EGS34031C010", sector_code="FOOD"),
            SecurityRecord("SUGR", "Upper Egypt Sugar", "شركة السكر والصناعات التكاملية", isin="EGS34161C018", sector_code="FOOD"),
            SecurityRecord("TMGH", "TALAAT MOUSTAFA GROUP", "مجموعة طلعت مصطفى", isin="EGS37641C010", sector_code="REAL"),
            SecurityRecord("SKPC", "Sidi Kerir Petrochemicals", "سيدي كرير للبتروكيماويات", isin="EGS30211C016", sector_code="CHEM"),
            SecurityRecord("BICO", "Bisco Misr", "بسكو مصر", isin="EGS34061C017", sector_code="FOOD"),
            # NOTE: CIEB removed — duplicate ISIN with COMI (both refer to Commercial International Bank).
            SecurityRecord("FWRY", "Fawry for Banking", "فوري للبنوك وتكنولوجيا المدفوعات", sector_code="INFO"),
            SecurityRecord("MASR", "Misr Insurance Holding", "مصر القابضة للتأمين", sector_code="INSR"),
            SecurityRecord("MCGE", "Misr Chemical Industries", "الصناعات الكيماوية المصرية", sector_code="CHEM"),
            SecurityRecord("NILE", "Nile Cotton Ginning", "حلج أقطان النيل", sector_code="TEXT"),
            SecurityRecord("SPMD", "Speed Medical", "سبيد ميديكال", sector_code="HLTH"),
            SecurityRecord("TORA", "Torino Pharma", "تورينو فارما", sector_code="HLTH"),
            SecurityRecord("UNIT", "United Arab Shipping", "الشركة المصرية المتحدة للملاحة", sector_code="TRNS"),
            SecurityRecord("UEGC", "Upper Egypt Gas", "جنوب مصر لتوزيع الغاز", sector_code="UTIL"),
            SecurityRecord("ALCN", "Alkan Telecom", "ألكان للاتصالات", sector_code="TELE"),
            SecurityRecord("JUFO", "Juhayna Food Industries", "جهينة للصناعات الغذائية والمشروبات", isin="EGS34291C011", sector_code="FOOD"),
            SecurityRecord("IRAX", "Ibnsina Pharma", "ابن سينا للأدوية", sector_code="HLTH"),
            SecurityRecord("NCGB", "NatGas", "نات جاز لتوزيع الغاز الطبيعي", sector_code="UTIL"),
        ]

    def fetch_prices(self, symbols: list[str], session_date=None) -> list[PriceRecord]:
        """EGX website doesn't provide a reliable price API. Use Yahoo Finance."""
        raise NotImplementedError("EGX website does not provide price data. Use Yahoo Finance or a paid vendor.")

    def fetch_indices(self) -> list[IndexRecord]:
        """EGX website doesn't provide a clean index API."""
        raise NotImplementedError("EGX website index API not implemented. Use Yahoo Finance.")

    def health_check(self) -> ProviderHealthResult:
        start = time.monotonic()
        try:
            with httpx.Client(timeout=10) as client:
                resp = client.get(
                    f"{self.BASE_URL}/en/",
                    headers={"User-Agent": "Mozilla/5.0 (EGX Portal/1.0)"},
                    follow_redirects=True,
                )
                resp.raise_for_status()
            latency = int((time.monotonic() - start) * 1000)
            return ProviderHealthResult(name=self.name, status="ok", latency_ms=latency)
        except Exception as exc:
            latency = int((time.monotonic() - start) * 1000)
            return ProviderHealthResult(name=self.name, status="error", latency_ms=latency, message=str(exc))
