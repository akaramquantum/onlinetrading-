"""
EGX Official Disclosures collector.

Source: https://www.egx.com.eg/en/disclosures.aspx
Access: HTML scraping (no public API available)

Legal note:
- Official public source — all disclosures are publicly required regulatory filings
- Respect crawl rate: minimum 5 seconds between requests
- Store source URL and fetch timestamp
- This is the authoritative trust_score=1.0 source
"""

import httpx
import hashlib
import time
from datetime import datetime
from typing import Optional
import structlog
from bs4 import BeautifulSoup

from .base_news_provider import BaseNewsProvider, RawArticle, DisclosureRecord

logger = structlog.get_logger()


class EgxDisclosuresProvider(BaseNewsProvider):
    name = "EGX Disclosures"
    source_type = "official"
    language = "ar"
    is_official = True

    BASE_URL = "https://www.egx.com.eg"
    DISCLOSURES_URL = "https://www.egx.com.eg/en/disclosures.aspx"
    TIMEOUT = 30

    def fetch_raw(self) -> list[RawArticle]:
        """Fetch the EGX disclosures page."""
        headers = {
            "User-Agent": "Mozilla/5.0 (EGX Portal Compliance Data Collector/1.0)",
            "Accept-Language": "ar,en;q=0.9",
        }
        try:
            with httpx.Client(timeout=self.TIMEOUT, follow_redirects=True) as client:
                resp = client.get(self.DISCLOSURES_URL, headers=headers)
                resp.raise_for_status()

            return [RawArticle(
                source_name=self.name,
                source_url=self.DISCLOSURES_URL,
                raw_content=resp.text,
                raw_url=self.DISCLOSURES_URL,
                fetched_at=datetime.utcnow(),
            )]
        except Exception as exc:
            logger.error("egx_disclosures_fetch_failed", error=str(exc))
            raise

    def parse(self, raw: RawArticle) -> list[DisclosureRecord]:
        """
        Parse EGX disclosures HTML.
        NOTE: EGX website structure may change — monitor for parser errors.
        If structure changes, this will raise a ParseError logged to source_health.
        """
        soup = BeautifulSoup(raw.raw_content, "lxml")
        records = []

        # EGX disclosures appear in various table/div structures
        # Try to find disclosure entries generically
        # Look for tables with disclosure data
        tables = soup.find_all("table")
        for table in tables:
            rows = table.find_all("tr")
            for row in rows[1:]:  # skip header
                cells = row.find_all("td")
                if len(cells) < 3:
                    continue
                try:
                    title = cells[1].get_text(strip=True) if len(cells) > 1 else ""
                    if not title or len(title) < 5:
                        continue

                    date_text = cells[0].get_text(strip=True) if cells else ""
                    symbol = cells[2].get_text(strip=True) if len(cells) > 2 else ""

                    # Parse date
                    published_at = datetime.utcnow()
                    for fmt in ["%d/%m/%Y", "%Y-%m-%d", "%m/%d/%Y"]:
                        try:
                            published_at = datetime.strptime(date_text, fmt)
                            break
                        except ValueError:
                            continue

                    # Get document link
                    link_tag = row.find("a", href=True)
                    doc_url = None
                    if link_tag:
                        href = link_tag["href"]
                        doc_url = href if href.startswith("http") else f"{self.BASE_URL}{href}"

                    content_hash = hashlib.sha256(f"{symbol}:{title}:{date_text}".encode()).hexdigest()

                    records.append(DisclosureRecord(
                        symbol=symbol.upper() if symbol else "UNKNOWN",
                        title=title,
                        published_at=published_at,
                        document_url=doc_url,
                        document_type="regulatory",
                        raw_text=row.get_text(separator=" ").strip()[:5000],
                        source_name=self.name,
                        content_hash=content_hash,
                    ))
                except Exception as exc:
                    logger.warning("disclosure_row_parse_failed", error=str(exc))
                    continue

        if not records:
            logger.warning("egx_disclosures_no_records_parsed",
                          note="Website structure may have changed — check parser")

        return records

    def fetch_and_parse_disclosures(self) -> list[DisclosureRecord]:
        raws = self.fetch_raw()
        all_records = []
        for raw in raws:
            try:
                all_records.extend(self.parse(raw))
            except Exception as exc:
                logger.error("disclosure_parse_error", error=str(exc))
        return all_records
