"""
Reads technical indicators from the DB and produces a technical signal.
"""
from agents.base_agent import BaseAgent, AgentResult


class TechnicalAgent(BaseAgent):
    name = "technical_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        ind = context.get("indicators")
        if not ind:
            result.status = "skipped"
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No technical indicators available yet."
            return

        score = ind.get("technical_score") or 50.0
        signal = ind.get("signal_label") or "Neutral"
        rsi = ind.get("rsi14")
        macd_hist = ind.get("macd_histogram")
        trend_short = ind.get("trend_short")
        trend_medium = ind.get("trend_medium")
        vol_spike = ind.get("vol_spike", False)
        warnings = ind.get("warnings", [])

        reasons = []
        if rsi is not None:
            if rsi < 30:
                reasons.append(f"RSI {rsi:.1f} oversold — potential reversal zone")
            elif rsi > 70:
                reasons.append(f"RSI {rsi:.1f} overbought — caution")
            else:
                reasons.append(f"RSI {rsi:.1f} neutral zone")

        if macd_hist is not None:
            if macd_hist > 0:
                reasons.append("MACD histogram positive — bullish momentum")
            else:
                reasons.append("MACD histogram negative — bearish momentum")

        if trend_short and trend_medium:
            reasons.append(f"Trend: short={trend_short}, medium={trend_medium}")

        if vol_spike:
            reasons.append("Volume spike detected — high activity")

        if warnings:
            reasons.append(f"Note: {', '.join(warnings)}")

        result.output_json = {
            "technical_score": score, "signal_label": signal,
            "rsi14": rsi, "macd_histogram": macd_hist,
            "trend_short": trend_short, "trend_medium": trend_medium,
            "vol_spike": vol_spike, "warnings": warnings,
        }
        result.confidence_score = min(0.9, score / 100)
        result.risk_score = max(0.1, 1.0 - score / 100)
        result.reasoning_text = " | ".join(reasons) if reasons else signal
        result.signal_label = signal
