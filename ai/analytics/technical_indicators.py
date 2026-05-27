"""
Technical indicators calculator.
Uses numpy/pandas for calculations. No external TA libraries required.
Calculates: MA20/50/200, EMA12/26, RSI14, MACD(12,26,9), ATR14, Bollinger Bands(20,2),
            Volume spike detection, Support/Resistance, Trend classification, Technical score.
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Optional
import math


@dataclass
class PriceBar:
    date: str
    open: float
    high: float
    low: float
    close: float
    volume: int


@dataclass
class IndicatorResult:
    symbol: str
    session_date: str
    # Moving averages
    ma20: Optional[float] = None
    ma50: Optional[float] = None
    ma200: Optional[float] = None
    ema12: Optional[float] = None
    ema26: Optional[float] = None
    # RSI
    rsi14: Optional[float] = None
    # MACD
    macd_line: Optional[float] = None
    macd_signal: Optional[float] = None
    macd_histogram: Optional[float] = None
    # Bollinger
    bb_upper: Optional[float] = None
    bb_middle: Optional[float] = None
    bb_lower: Optional[float] = None
    bb_width: Optional[float] = None
    # ATR
    atr14: Optional[float] = None
    # Volume
    vol_spike: bool = False
    vol_spike_ratio: Optional[float] = None
    avg_vol20: Optional[int] = None
    # Support / Resistance
    support1: Optional[float] = None
    resistance1: Optional[float] = None
    # Trend
    trend_short: Optional[str] = None
    trend_medium: Optional[str] = None
    trend_long: Optional[str] = None
    # Composite
    technical_score: Optional[float] = None
    signal_label: Optional[str] = None
    data_points_used: int = 0
    warnings: list[str] = field(default_factory=list)


def _sma(values: list[float], period: int) -> Optional[float]:
    if len(values) < period:
        return None
    return sum(values[-period:]) / period


def _ema_series(closes: list[float], period: int) -> list[Optional[float]]:
    """Returns full EMA series (None for positions with insufficient data)."""
    result: list[Optional[float]] = [None] * len(closes)
    if len(closes) < period:
        return result
    k = 2.0 / (period + 1)
    # seed with SMA
    seed = sum(closes[:period]) / period
    result[period - 1] = seed
    for i in range(period, len(closes)):
        result[i] = closes[i] * k + result[i - 1] * (1 - k)
    return result


def _rsi(closes: list[float], period: int = 14) -> Optional[float]:
    if len(closes) < period + 1:
        return None
    gains, losses = [], []
    for i in range(1, len(closes)):
        delta = closes[i] - closes[i - 1]
        gains.append(max(delta, 0))
        losses.append(max(-delta, 0))
    # Wilder smoothing
    avg_gain = sum(gains[:period]) / period
    avg_loss = sum(losses[:period]) / period
    for i in range(period, len(gains)):
        avg_gain = (avg_gain * (period - 1) + gains[i]) / period
        avg_loss = (avg_loss * (period - 1) + losses[i]) / period
    if avg_loss == 0:
        return 100.0
    rs = avg_gain / avg_loss
    return round(100 - (100 / (1 + rs)), 2)


def _atr(bars: list[PriceBar], period: int = 14) -> Optional[float]:
    if len(bars) < period + 1:
        return None
    trs = []
    for i in range(1, len(bars)):
        prev_close = bars[i - 1].close
        tr = max(
            bars[i].high - bars[i].low,
            abs(bars[i].high - prev_close),
            abs(bars[i].low - prev_close),
        )
        trs.append(tr)
    if len(trs) < period:
        return None
    # Wilder ATR
    atr = sum(trs[:period]) / period
    for tr in trs[period:]:
        atr = (atr * (period - 1) + tr) / period
    return round(atr, 4)


def _bollinger(closes: list[float], period: int = 20, num_std: float = 2.0):
    if len(closes) < period:
        return None, None, None, None
    window = closes[-period:]
    middle = sum(window) / period
    variance = sum((x - middle) ** 2 for x in window) / period
    std = math.sqrt(variance)
    upper = middle + num_std * std
    lower = middle - num_std * std
    width = (upper - lower) / middle if middle != 0 else None
    return round(upper, 4), round(middle, 4), round(lower, 4), round(width, 4) if width else None


def _support_resistance(bars: list[PriceBar], lookback: int = 20) -> tuple[Optional[float], Optional[float]]:
    if len(bars) < lookback:
        return None, None
    recent = bars[-lookback:]
    support = min(b.low for b in recent)
    resistance = max(b.high for b in recent)
    return round(support, 4), round(resistance, 4)


def _classify_trend(price: float, ma20: Optional[float], ma50: Optional[float], ma200: Optional[float]) -> tuple[str, str, str]:
    short = "sideways"
    medium = "sideways"
    long_ = "sideways"
    if ma20:
        short = "bullish" if price > ma20 else "bearish"
    if ma50:
        medium = "bullish" if price > ma50 else "bearish"
    if ma200:
        long_ = "bullish" if price > ma200 else "bearish"
    return short, medium, long_


def _technical_score(result: IndicatorResult, current_price: float) -> tuple[float, str]:
    """
    Composite 0-100 score based on indicator confluence.
    >70 = Strong Watch, 55-70 = Watch, 45-55 = Neutral,
    30-45 = Wait for Confirmation, <30 = Avoid for Now (decision-support labels only)
    """
    score = 50.0
    signals = []

    # RSI
    if result.rsi14 is not None:
        if result.rsi14 < 30:
            score += 12; signals.append("RSI_oversold")
        elif result.rsi14 < 40:
            score += 6
        elif result.rsi14 > 70:
            score -= 12; signals.append("RSI_overbought")
        elif result.rsi14 > 60:
            score -= 6

    # MACD histogram
    if result.macd_histogram is not None:
        if result.macd_histogram > 0:
            score += 8; signals.append("MACD_bullish")
        else:
            score -= 8; signals.append("MACD_bearish")

    # Price vs MAs
    if result.ma20 and current_price > result.ma20:
        score += 5
    elif result.ma20:
        score -= 5
    if result.ma50 and current_price > result.ma50:
        score += 7
    elif result.ma50:
        score -= 7
    if result.ma200 and current_price > result.ma200:
        score += 8
    elif result.ma200:
        score -= 8

    # Bollinger position
    if result.bb_upper and result.bb_lower:
        bb_range = result.bb_upper - result.bb_lower
        if bb_range > 0:
            pos = (current_price - result.bb_lower) / bb_range
            if pos < 0.2:
                score += 8; signals.append("BB_near_lower")
            elif pos > 0.8:
                score -= 8; signals.append("BB_near_upper")

    # Volume spike adds conviction
    if result.vol_spike and result.macd_histogram and result.macd_histogram > 0:
        score += 5; signals.append("vol_spike_bullish")
    elif result.vol_spike and result.macd_histogram and result.macd_histogram < 0:
        score -= 5; signals.append("vol_spike_bearish")

    # Trend confluence bonus
    trends = [result.trend_short, result.trend_medium, result.trend_long]
    bull_count = trends.count("bullish")
    bear_count = trends.count("bearish")
    if bull_count == 3:
        score += 5
    elif bear_count == 3:
        score -= 5

    score = max(0.0, min(100.0, score))

    # AI Safety: per CLAUDE.md, never emit "Buy"/"Sell" labels.
    # Map composite technical score to decision-support labels only.
    if score >= 70:
        label = "Strong Watch"
    elif score >= 55:
        label = "Watch"
    elif score >= 45:
        label = "Neutral"
    elif score >= 30:
        label = "Wait for Confirmation"
    else:
        label = "Avoid for Now"

    return round(score, 1), label


def calculate(symbol: str, bars: list[PriceBar]) -> IndicatorResult:
    """
    Main calculation entry point.
    bars must be sorted oldest->newest. Minimum 10 bars for any output.
    """
    result = IndicatorResult(symbol=symbol, session_date=bars[-1].date if bars else "")
    result.data_points_used = len(bars)

    if len(bars) < 10:
        result.warnings.append("insufficient_data")
        return result

    closes = [b.close for b in bars]
    current_price = closes[-1]

    # MAs
    result.ma20 = _sma(closes, 20)
    result.ma50 = _sma(closes, 50)
    result.ma200 = _sma(closes, 200)

    # EMAs for MACD
    ema12_series = _ema_series(closes, 12)
    ema26_series = _ema_series(closes, 26)
    result.ema12 = ema12_series[-1]
    result.ema26 = ema26_series[-1]

    # MACD
    if result.ema12 is not None and result.ema26 is not None:
        macd_values = []
        for e12, e26 in zip(ema12_series, ema26_series):
            if e12 is not None and e26 is not None:
                macd_values.append(e12 - e26)
        if macd_values:
            result.macd_line = round(macd_values[-1], 4)
            signal_series = _ema_series(macd_values, 9)
            sig = signal_series[-1]
            if sig is not None:
                result.macd_signal = round(sig, 4)
                result.macd_histogram = round(result.macd_line - sig, 4)

    # RSI
    result.rsi14 = _rsi(closes, 14)

    # Bollinger
    result.bb_upper, result.bb_middle, result.bb_lower, result.bb_width = _bollinger(closes, 20, 2.0)

    # ATR
    result.atr14 = _atr(bars, 14)

    # Volume spike
    if len(bars) >= 20:
        volumes = [b.volume for b in bars if b.volume > 0]
        if volumes:
            avg_vol = sum(volumes[-20:]) / min(20, len(volumes))
            current_vol = bars[-1].volume
            if avg_vol > 0:
                ratio = current_vol / avg_vol
                result.avg_vol20 = int(avg_vol)
                result.vol_spike_ratio = round(ratio, 2)
                result.vol_spike = ratio >= 2.0

    # Support / Resistance
    result.support1, result.resistance1 = _support_resistance(bars, 20)

    # Trend
    result.trend_short, result.trend_medium, result.trend_long = _classify_trend(
        current_price, result.ma20, result.ma50, result.ma200
    )

    # Composite score
    result.technical_score, result.signal_label = _technical_score(result, current_price)

    if len(bars) < 50:
        result.warnings.append("limited_history_lt50")
    if len(bars) < 200:
        result.warnings.append("ma200_insufficient")

    return result
