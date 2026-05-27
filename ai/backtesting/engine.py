"""
Backtesting engine — runs strategies on historical OHLCV data.
Returns trade signals, P&L, and summary metrics.

DISCLAIMER: Backtesting uses historical data only. Past performance does not
guarantee future results. This is for educational purposes only, not financial advice.
All investments involve risk.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from datetime import date, datetime
from typing import List, Optional, Dict, Any
import logging

logger = logging.getLogger(__name__)

DISCLAIMER = (
    "Backtesting uses historical data only. Past performance does not guarantee "
    "future results. This is for educational purposes only, not financial advice. "
    "All investments involve risk."
)

@dataclass
class Bar:
    date: date
    open: float
    high: float
    low: float
    close: float
    volume: int

@dataclass
class Signal:
    signal_date: date
    signal_type: str    # buy | sell | hold
    price: float
    reason_code: str
    reason_text: str
    quantity: float = 1.0
    pnl_pct: Optional[float] = None

@dataclass
class BacktestMetrics:
    total_trades: int = 0
    winning_trades: int = 0
    losing_trades: int = 0
    win_rate: float = 0.0
    total_return_pct: float = 0.0
    annualized_return: float = 0.0
    avg_win_pct: float = 0.0
    avg_loss_pct: float = 0.0
    profit_factor: float = 0.0
    max_drawdown_pct: float = 0.0
    sharpe_ratio: float = 0.0
    max_consec_losses: int = 0
    start_price: float = 0.0
    end_price: float = 0.0
    buy_hold_return: float = 0.0
    bars_used: int = 0
    disclaimer: str = DISCLAIMER


def run_backtest(
    bars: List[Bar],
    strategy_name: str,
    strategy_params: Dict[str, Any],
) -> tuple[BacktestMetrics, List[Signal]]:
    """
    Main entry point. Returns (metrics, signals).
    strategy_name: 'ma_crossover' | 'rsi_threshold' | 'vol_disclosure'
    """
    from backtesting.strategies.ma_crossover import MaCrossoverStrategy
    from backtesting.strategies.rsi_threshold import RsiThresholdStrategy
    from backtesting.strategies.vol_disclosure import VolDisclosureStrategy

    strategy_map = {
        "ma_crossover": MaCrossoverStrategy,
        "rsi_threshold": RsiThresholdStrategy,
        "vol_disclosure": VolDisclosureStrategy,
    }

    if strategy_name not in strategy_map:
        raise ValueError(f"Unknown strategy: {strategy_name}. Valid: {list(strategy_map)}")

    strategy_cls = strategy_map[strategy_name]
    strategy = strategy_cls(strategy_params)
    signals = strategy.generate_signals(bars)

    metrics = _calculate_metrics(bars, signals)
    return metrics, signals


def _calculate_metrics(bars: List[Bar], signals: List[Signal]) -> BacktestMetrics:
    m = BacktestMetrics()
    m.bars_used = len(bars)

    if not bars:
        return m

    m.start_price = bars[0].close
    m.end_price = bars[-1].close
    m.buy_hold_return = ((m.end_price - m.start_price) / m.start_price * 100) if m.start_price else 0.0

    # Simulate trades: pair buy->sell signals
    buys = [s for s in signals if s.signal_type == "buy"]
    sells = [s for s in signals if s.signal_type == "sell"]

    trades: list[tuple[Signal, Signal]] = []
    sell_iter = iter(sells)
    current_sell = next(sell_iter, None)
    for buy in buys:
        while current_sell and current_sell.signal_date <= buy.signal_date:
            current_sell = next(sell_iter, None)
        if current_sell:
            trades.append((buy, current_sell))
            current_sell = next(sell_iter, None)

    m.total_trades = len(trades)
    if not trades:
        return m

    pnls: list[float] = []
    gross_profit = 0.0
    gross_loss = 0.0
    consec = 0
    max_consec = 0

    for buy, sell in trades:
        if buy.price > 0:
            pnl = (sell.price - buy.price) / buy.price * 100
        else:
            pnl = 0.0
        buy.pnl_pct = pnl
        sell.pnl_pct = pnl
        pnls.append(pnl)
        if pnl > 0:
            m.winning_trades += 1
            gross_profit += pnl
            consec = 0
        else:
            m.losing_trades += 1
            gross_loss += abs(pnl)
            consec += 1
            max_consec = max(max_consec, consec)

    m.max_consec_losses = max_consec
    m.win_rate = m.winning_trades / m.total_trades if m.total_trades else 0.0

    win_pnls = [p for p in pnls if p > 0]
    loss_pnls = [p for p in pnls if p <= 0]
    m.avg_win_pct = sum(win_pnls) / len(win_pnls) if win_pnls else 0.0
    m.avg_loss_pct = sum(loss_pnls) / len(loss_pnls) if loss_pnls else 0.0
    m.profit_factor = gross_profit / gross_loss if gross_loss > 0 else (gross_profit if gross_profit else 0.0)

    # Total return: compound all trades (simplified: sum of sequential trade returns)
    m.total_return_pct = sum(pnls)

    # Annualized return
    if len(bars) > 1:
        trading_days = len(bars)
        years = trading_days / 252.0
        if years > 0 and m.start_price > 0:
            cumulative = (1 + m.total_return_pct / 100)
            m.annualized_return = (cumulative ** (1 / years) - 1) * 100

    # Max drawdown: track equity curve
    equity = 100.0
    peak = 100.0
    max_dd = 0.0
    for pnl in pnls:
        equity *= (1 + pnl / 100)
        if equity > peak:
            peak = equity
        dd = (peak - equity) / peak * 100
        if dd > max_dd:
            max_dd = dd
    m.max_drawdown_pct = max_dd

    # Sharpe ratio (simplified, risk-free=0, daily returns from bars)
    if len(pnls) > 1:
        avg = sum(pnls) / len(pnls)
        variance = sum((p - avg) ** 2 for p in pnls) / len(pnls)
        std = variance ** 0.5
        m.sharpe_ratio = (avg / std) * (252 ** 0.5) if std > 0 else 0.0

    return m
