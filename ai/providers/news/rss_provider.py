"""
Generic RSS/Atom feed provider for financial news sources.

Supported sources:
- Mubasher Egypt: https://www.mubasher.info/countries/eg/news/rss
- Al Borsa: https://alborsanews.com/feed
- Amwal Al Ghad: https://www.amwalalghad.com/feed
- Daily News Egypt: https://dailynewsegypt.com/feed

Legal note: Only use public RSS feeds. Store summaries not full articles.
Respect robots.txt and rate limits.
"""

import feedparser
import httpx
import hashlib
import time
from datetime import datetime, timezone
from typing import Optional
import structlog

from .base_news_provider import BaseNewsProvider, RawArticle, ParsedArticle

logger = structlog.get_logger()


class RssNewsProvider(BaseNewsProvider):
    """Generic RSS feed collector."""

    def __init__(
        self,
        name: str,
        feed_url: str,
        source_url: str,
        language: str = "ar",
        source_type: str = "financial",
        trust_score: float = 0.75,
        is_official: bool = False,
    ):
        self.name = name
        self.feed_url = feed_url
        self.source_url = source_url
        self.language = language
        self.source_type = source_type
        self.trust_score = trust_score
        self.is_official = is_official

    def fetch_raw(self) -> list[RawArticle]:
        """Fetch RSS feed and return raw entries as RawArticle objects."""
        headers = {
            "User-Agent": "Mozilla/5.0 (EGX Portal News Collector/1.0 — Non-commercial research)"
        }
        try:
            with httpx.Client(timeout=15, follow_redirects=True) as client:
                resp = client.get(self.feed_url, headers=headers)
                resp.raise_for_status()
                raw_content = resp.text

            return [RawArticle(
                source_name=self.name,
                source_url=self.source_url,
                raw_content=raw_content,
                raw_url=self.feed_url,
                fetched_at=datetime.utcnow(),
            )]
        except Exception as exc:
            logger.error("rss_fetch_failed", source=self.name, url=self.feed_url, error=str(exc))
            raise

    def parse(self, raw: RawArticle) -> list[ParsedArticle]:
        """Parse RSS XML into structured articles."""
        feed = feedparser.parse(raw.raw_content)
        articles = []

        for entry in feed.entries[:50]:  # limit to 50 most recent
            try:
                title = entry.get("title", "").strip()
                if not title:
                    continue

                # Get published date
                published_at = datetime.utcnow()
                if hasattr(entry, "published_parsed") and entry.published_parsed:
                    try:
                        import calendar
                        published_at = datetime.utcfromtimestamp(
                            calendar.timegm(entry.published_parsed)
                        )
                    except Exception:
                        pass

                # Get body summary (store summary not full text)
                body = None
                if hasattr(entry, "summary"):
                    body = entry.summary[:2000] if entry.summary else None
                elif hasattr(entry, "description"):
                    body = entry.description[:2000] if entry.description else None

                # Clean HTML from body
                if body:
                    from bs4 import BeautifulSoup
                    body = BeautifulSoup(body, "html.parser").get_text(separator=" ").strip()[:2000]

                content_hash = hashlib.sha256(title.encode("utf-8")).hexdigest()
                article_url = entry.get("link", raw.feed_url if hasattr(raw, 'feed_url') else self.feed_url)

                articles.append(ParsedArticle(
                    source_name=self.name,
                    source_url=self.source_url,
                    title=title,
                    body=body,
                    author=entry.get("author"),
                    published_at=published_at,
                    language=self.language,
                    content_hash=content_hash,
                    raw_url=article_url,
                    is_official=self.is_official,
                ))
            except Exception as exc:
                logger.warning("rss_entry_parse_failed", source=self.name, error=str(exc))
                continue

        return articles


# ── Configured provider instances ─────────────────────────────────────────────

MUBASHER_EGYPT = RssNewsProvider(
    name="Mubasher Egypt",
    feed_url="https://www.mubasher.info/countries/eg/news/rss",
    source_url="https://www.mubasher.info/countries/eg/news",
    language="ar",
    trust_score=0.8,
)

AL_BORSA = RssNewsProvider(
    name="Al Borsa News",
    feed_url="https://alborsanews.com/feed",
    source_url="https://alborsanews.com",
    language="ar",
    trust_score=0.75,
)

AMWAL_AL_GHAD = RssNewsProvider(
    name="Amwal Al Ghad",
    feed_url="https://www.amwalalghad.com/feed",
    source_url="https://www.amwalalghad.com",
    language="ar",
    trust_score=0.75,
)

DAILY_NEWS_EGYPT = RssNewsProvider(
    name="Daily News Egypt",
    feed_url="https://dailynewsegypt.com/feed",
    source_url="https://dailynewsegypt.com",
    language="en",
    trust_score=0.7,
)

ALL_RSS_PROVIDERS = [MUBASHER_EGYPT, AL_BORSA, AMWAL_AL_GHAD, DAILY_NEWS_EGYPT]
