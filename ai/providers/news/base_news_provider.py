from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Optional
import hashlib


@dataclass
class RawArticle:
    source_name: str
    source_url: str
    raw_content: str
    raw_url: Optional[str] = None
    fetched_at: datetime = field(default_factory=datetime.utcnow)

    @property
    def content_hash(self) -> str:
        return hashlib.sha256(self.raw_content.encode('utf-8')).hexdigest()


@dataclass
class ParsedArticle:
    source_name: str
    source_url: str
    title: str
    body: Optional[str]
    author: Optional[str]
    published_at: datetime
    language: str
    content_hash: str
    raw_url: Optional[str] = None
    title_ar: Optional[str] = None
    event_type: Optional[str] = None
    is_official: bool = False

    @classmethod
    def from_raw(cls, raw: RawArticle, title: str, body: Optional[str],
                 author: Optional[str], published_at: datetime, language: str,
                 **kwargs) -> 'ParsedArticle':
        return cls(
            source_name=raw.source_name,
            source_url=raw.source_url,
            title=title,
            body=body,
            author=author,
            published_at=published_at,
            language=language,
            content_hash=hashlib.sha256(title.encode('utf-8')).hexdigest(),
            raw_url=raw.raw_url,
            **kwargs,
        )


@dataclass
class DisclosureRecord:
    symbol: str
    title: str
    published_at: datetime
    document_url: Optional[str]
    document_type: str
    raw_text: Optional[str]
    source_name: str
    content_hash: str
    event_type: Optional[str] = None
    title_ar: Optional[str] = None


class BaseNewsProvider(ABC):
    name: str = "base_news"
    source_type: str = "financial"
    language: str = "ar"
    is_official: bool = False

    @abstractmethod
    def fetch_raw(self) -> list[RawArticle]:
        """Fetch raw content from the source."""
        ...

    @abstractmethod
    def parse(self, raw: RawArticle) -> list[ParsedArticle]:
        """Parse raw content into structured articles."""
        ...

    def fetch_and_parse(self) -> list[ParsedArticle]:
        """Convenience method: fetch raw then parse."""
        articles = []
        for raw in self.fetch_raw():
            try:
                articles.extend(self.parse(raw))
            except Exception as exc:
                import structlog
                structlog.get_logger().warning("parse_failed", source=self.name, error=str(exc))
        return articles
