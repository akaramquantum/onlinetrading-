"""
Analyzes current price vs historical context.
Looks for: price trend, volume confirmation, session activity.
"""
from agents.base_agent import BaseAgent, AgentResult


class MarketDataAgent(BaseAgent):
    name = "market_data_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        price = context.get("price")
        if not price:
            result.status = "skipped"
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No price data available."
            return

        close = price.get("close") or price.get("last")
        change_pct = price.get("change_pct") or 0.0
        volume = price.get("volume") or 0
        avg_vol = price.get("avg_volume_20") or volume

        signals = []
        score = 50.0

        # Price direction
        if change_pct > 3:
            score += 15; signals.append(f"Strong up move +{change_pct:.1f}%")
        elif change_pct > 1:
            score += 8; signals.append(f"Up move +{change_pct:.1f}%")
        elif change_pct < -3:
            score -= 15; signals.append(f"Strong down move {change_pct:.1f}%")
        elif change_pct < -1:
            score -= 8; signals.append(f"Down move {change_pct:.1f}%")
        else:
            signals.append(f"Flat ({change_pct:+.2f}%)")

        # Volume confirmation
        if avg_vol > 0:
            vol_ratio = volume / avg_vol
            if vol_ratio > 2.0 and change_pct > 0:
                score += 10; signals.append(f"Volume spike {vol_ratio:.1f}x on up move — bullish confirmation")
            elif vol_ratio > 2.0 and change_pct < 0:
                score -= 10; signals.append(f"Volume spike {vol_ratio:.1f}x on down move — bearish confirmation")
            elif vol_ratio < 0.3:
                signals.append("Low volume — low conviction move")

        score = max(0.0, min(100.0, score))
        result.output_json = {
            "close": close, "change_pct": change_pct,
            "volume": volume, "signals": signals,
        }
        result.confidence_score = min(0.9, score / 100)
        result.risk_score = max(0.1, 1.0 - score / 100)
        result.reasoning_text = " | ".join(signals) if signals else "No significant price signal."

        if score >= 65:
            result.signal_label = "Positive Momentum"
        elif score >= 50:
            result.signal_label = "Watch"
        elif score >= 35:
            result.signal_label = "Wait for Confirmation"
        else:
            result.signal_label = "Negative Pressure"
