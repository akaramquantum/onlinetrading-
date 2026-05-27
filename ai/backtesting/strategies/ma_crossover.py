from typing import List, Dict, Any
from backtesting.engine import Bar, Signal
from backtesting.strategies.base_strategy import BaseStrategy


class MaCrossoverStrategy(BaseStrategy):
    """
    Moving average crossover:
    BUY when fast MA crosses above slow MA.
    SELL when fast MA crosses below slow MA.
    Default params: {fast: 20, slow: 50}
    """
    def generate_signals(self, bars: List[Bar]) -> List[Signal]:
        fast = int(self.params.get("fast", 20))
        slow = int(self.params.get("slow", 50))
        if len(bars) < slow + 1:
            return []

        closes = [b.close for b in bars]
        signals: List[Signal] = []
        in_position = False

        for i in range(slow, len(bars)):
            fast_ma = sum(closes[i - fast + 1:i + 1]) / fast
            slow_ma = sum(closes[i - slow + 1:i + 1]) / slow
            prev_fast = sum(closes[i - fast:i]) / fast
            prev_slow = sum(closes[i - slow:i]) / slow

            # Cross up: fast crosses above slow
            if not in_position and prev_fast <= prev_slow and fast_ma > slow_ma:
                signals.append(Signal(
                    signal_date=bars[i].date,
                    signal_type="buy",
                    price=bars[i].close,
                    reason_code="ma_cross_up",
                    reason_text=f"MA{fast} ({fast_ma:.2f}) crossed above MA{slow} ({slow_ma:.2f})",
                ))
                in_position = True

            # Cross down: fast crosses below slow
            elif in_position and prev_fast >= prev_slow and fast_ma < slow_ma:
                signals.append(Signal(
                    signal_date=bars[i].date,
                    signal_type="sell",
                    price=bars[i].close,
                    reason_code="ma_cross_down",
                    reason_text=f"MA{fast} ({fast_ma:.2f}) crossed below MA{slow} ({slow_ma:.2f})",
                ))
                in_position = False

        return signals
