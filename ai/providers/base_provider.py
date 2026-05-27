from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional
import structlog

logger = structlog.get_logger()


@dataclass
class ProviderHealthResult:
    name: str
    status: str  # ok | error | rate_limited
    latency_ms: int
    message: Optional[str] = None
    checked_at: datetime = field(default_factory=datetime.utcnow)


@dataclass
class SecurityRecord:
    symbol: str
    company_name_en: str
    company_name_ar: str
    isin: Optional[str] = None
    sector_code: Optional[str] = None
    market: str = "EGX"
    board: Optional[str] = None
    currency: str = "EGP"
    status: str = "active"


@dataclass
class PriceRecord:
    symbol: str
    session_date: str  # YYYY-MM-DD
    open: Optional[float] = None
    high: Optional[float] = None
    low: Optional[float] = None
    close: Optional[float] = None
    last: Optional[float] = None
    change: Optional[float] = None
    change_pct: Optional[float] = None
    volume: Optional[int] = None
    turnover: Optional[float] = None
    trades_count: Optional[int] = None
    source_name: str = "unknown"
    quality_score: float = 1.0


@dataclass
class IndexRecord:
    index_code: str
    index_name: str
    last_value: float
    change: Optional[float] = None
    change_pct: Optional[float] = None
    session_date: Optional[str] = None
    timestamp: Optional[datetime] = None
    source_name: str = "unknown"


class BaseMarketProvider(ABC):
    """Abstract base class that every market data provider must implement."""

    name: str = "base"
    provider_type: str = "market"
    supports_realtime: bool = False
    supports_delayed: bool = False
    supports_historical: bool = False
    supports_securities_list: bool = False
    supports_indices: bool = False

    @abstractmethod
    def fetch_securities(self) -> list[SecurityRecord]:
        """Fetch the full securities master list."""
        ...

    @abstractmethod
    def fetch_prices(self, symbols: list[str], session_date: Optional[str] = None) -> list[PriceRecord]:
        """Fetch price data for given symbols."""
        ...

    @abstractmethod
    def fetch_indices(self) -> list[IndexRecord]:
        """Fetch index data."""
        ...

    @abstractmethod
    def health_check(self) -> ProviderHealthResult:
        """Check provider connectivity and return health result."""
        ...

    def is_egx_session_open(self) -> bool:
        """Check if EGX is currently in an active trading session."""
        import pytz
        from datetime import datetime
        cairo = pytz.timezone("Africa/Cairo")
        now = datetime.now(cairo)
        # EGX: Sunday (6) to Thursday (3) — weekday() Mon=0..Sun=6
        # So Sun=6, Mon=0, Tue=1, Wed=2, Thu=3
        if now.weekday() in (4, 5):  # Friday=4, Saturday=5
            return False
        open_h, open_m = 10, 0
        close_h, close_m = 15, 30
        session_open = now.replace(hour=open_h, minute=open_m, second=0, microsecond=0)
        session_close = now.replace(hour=close_h, minute=close_m, second=0, microsecond=0)
        return session_open <= now <= session_close

    def today_session_date(self) -> str:
        """Return today's session date in YYYY-MM-DD format."""
        from datetime import date
        return date.today().isoformat()
