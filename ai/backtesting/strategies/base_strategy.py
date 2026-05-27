from abc import ABC, abstractmethod
from typing import List, Dict, Any
from backtesting.engine import Bar, Signal


class BaseStrategy(ABC):
    def __init__(self, params: Dict[str, Any]):
        self.params = params

    @abstractmethod
    def generate_signals(self, bars: List[Bar]) -> List[Signal]:
        """Generate buy/sell signals from OHLCV bars."""
        ...
