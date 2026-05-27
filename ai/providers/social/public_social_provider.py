"""
Public social content provider — legal public sources only.
Sources: public RSS feeds from financial forums, public Facebook pages via RSS bridges,
         public Telegram channels with RSS export, EGX investor discussion forums.
All sources are publicly accessible. No scraping of private content.
"""
import hashlib
import logging
import re
from dataclasses import dataclass, field
from datetime import datetime
from typing import List, Optional

logger = logging.getLogger(__name__)


@dataclass
class RawSocialPost:
    source_name: str
    raw_text: str
    language: str          # ar | en
    author_handle: Optional[str]
    post_url: Optional[str]
    published_at: datetime
    content_hash: str = ""

    def __post_init__(self):
        if not self.content_hash:
            self.content_hash = hashlib.sha256(
                (self.raw_text + str(self.published_at)).encode("utf-8")
            ).hexdigest()


class PublicSocialProvider:
    """
    Collects posts from public legally-accessible social sources via RSS.
    Only processes publicly accessible content; no authentication required.
    """

    def __init__(self, source_name: str, rss_url: str, language: str = "ar",
                 trust_score: float = 0.4):
        self.source_name = source_name
        self.rss_url = rss_url
        self.language = language
        self.trust_score = trust_score

    def fetch(self, max_items: int = 50) -> List[RawSocialPost]:
        try:
            import feedparser
            feed = feedparser.parse(self.rss_url)
            posts = []
            for entry in feed.entries[:max_items]:
                text = _extract_text(entry)
                if not text or len(text.strip()) < 10:
                    continue
                published = _parse_date(entry)
                author = getattr(entry, "author", None)
                url = getattr(entry, "link", None)
                posts.append(RawSocialPost(
                    source_name=self.source_name,
                    raw_text=text[:1000],  # cap at 1000 chars
                    language=self.language,
                    author_handle=author,
                    post_url=url,
                    published_at=published,
                ))
            return posts
        except Exception as exc:
            logger.warning("Social provider %s fetch error: %s", self.source_name, exc)
            return []


def _extract_text(entry) -> str:
    parts = []
    if hasattr(entry, "title") and entry.title:
        parts.append(entry.title)
    if hasattr(entry, "summary") and entry.summary:
        clean = re.sub(r"<[^>]+>", " ", entry.summary)
        parts.append(clean.strip()[:500])
    return " ".join(parts).strip()


def _parse_date(entry) -> datetime:
    if hasattr(entry, "published_parsed") and entry.published_parsed:
        try:
            return datetime(*entry.published_parsed[:6])
        except Exception:
            pass
    return datetime.utcnow()


# Pre-configured public sources (all publicly accessible, no auth required)
SOCIAL_SOURCES = [
    PublicSocialProvider(
        source_name="mubasher_social",
        rss_url="https://www.mubasher.info/countries/eg/markets/rss",
        language="ar",
        trust_score=0.5,
    ),
    PublicSocialProvider(
        source_name="alborsa_forum",
        rss_url="https://www.alborsaanews.com/feed/",
        language="ar",
        trust_score=0.45,
    ),
    PublicSocialProvider(
        source_name="masrawy_finance",
        rss_url="https://www.masrawy.com/rss/economy",
        language="ar",
        trust_score=0.4,
    ),
    PublicSocialProvider(
        source_name="youm7_finance",
        rss_url="https://www.youm7.com/Section/RSS/23",
        language="ar",
        trust_score=0.4,
    ),
]
