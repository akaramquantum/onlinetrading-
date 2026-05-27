from typing import List, Dict, Any
from backtesting.engine import Bar, Signal
from backtesting.strategies.base_strategy import BaseStrategy


def _wilder_rsi(closes: List[float], period: int = 14) -> List[float]:
    if len(closes) < period + 1:
        return [50.0] * len(closes)
    gains, losses = [], []
    for i in range(1, len(closes)):
        diff = closes[i] - closes[i - 1]
        gains.append(max(diff, 0))
        losses.append(max(-diff, 0))
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    rsi_values = [float("nan")] * (period)
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
        rs = avg_gain / avg_loss if avg_loss > 0 else 100
        rsi_values.append(100 - 100 / (1 + rs))
    return rsi_values


class RsiThresholdStrategy(BaseStrategy):
    """
    RSI threshold:
    BUY when RSI crosses up through oversold level (default 30).
    SELL when RSI crosses down through overbought level (default 70).
    Default params: {rsi_period: 14, rsi_buy: 30, rsi_sell: 70}
    """
    def generate_signals(self, bars: List[Bar]) -> List[Signal]:
        period = int(self.params.get("rsi_period", 14))
        buy_level = float(self.params.get("rsi_buy", 30))
        sell_level = float(self.params.get("rsi_sell", 70))

        closes = [b.close for b in bars]
        rsi = _wilder_rsi(closes, period)
        signals: List[Signal] = []
        in_position = False

        for i in range(1, len(rsi)):
            prev_r = rsi[i - 1]
            curr_r = rsi[i]
            if prev_r != prev_r or curr_r != curr_r:  # NaN check
                continue

            if not in_position and prev_r <= buy_level and curr_r > buy_level:
                signals.append(Signal(
                    signal_date=bars[i].date,
                    signal_type="buy",
                    price=bars[i].close,
                    reason_code="rsi_oversold",
                    reason_text=f"RSI crossed above {buy_level} (RSI={curr_r:.1f})",
                ))
                in_position = True

            elif in_position and prev_r >= sell_level and curr_r < sell_level:
                signals.append(Signal(
                    signal_date=bars[i].date,
                    signal_type="sell",
                    price=bars[i].close,
                    reason_code="rsi_overbought",
                    reason_text=f"RSI crossed below {sell_level} (RSI={curr_r:.1f})",
                ))
                in_position = False

        return signals
