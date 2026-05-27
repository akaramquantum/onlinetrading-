"""
Analyzes recent news sentiment and impact for the symbol.
"""
from agents.base_agent import BaseAgent, AgentResult
from datetime import datetime, timedelta


class NewsAgent(BaseAgent):
    name = "news_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        articles = context.get("news_articles", [])
        if not articles:
            result.status = "skipped"
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No recent news articles found."
            return

        pos = sum(1 for a in articles if a.get("sentiment") == "positive")
        neg = sum(1 for a in articles if a.get("sentiment") == "negative")
        neu = sum(1 for a in articles if a.get("sentiment") == "neutral")
        total = len(articles)
        high_impact = [a for a in articles if (a.get("impact_score") or 0) >= 0.7]
        official_count = sum(1 for a in articles if a.get("is_official"))

        score = 50.0
        if total > 0:
            sentiment_ratio = (pos - neg) / total
            score += sentiment_ratio * 20

        if high_impact:
            dominant = max(
                set(a.get("sentiment", "neutral") for a in high_impact),
                key=lambda s: sum(1 for a in high_impact if a.get("sentiment") == s)
            )
            if dominant == "positive":
                score += 15
            elif dominant == "negative":
                score -= 15

        score = max(0.0, min(100.0, score))
        reasons = [
            f"{total} articles: {pos} positive, {neg} negative, {neu} neutral",
        ]
        if high_impact:
            reasons.append(f"{len(high_impact)} high-impact articles")
        if official_count:
            reasons.append(f"{official_count} from official/verified sources")

        result.output_json = {
            "total": total, "positive": pos, "negative": neg, "neutral": neu,
            "high_impact_count": len(high_impact), "official_count": official_count,
            "article_ids": [a.get("id") for a in articles[:10]],
        }
        result.confidence_score = min(0.85, 0.4 + (total * 0.05))
        result.risk_score = max(0.1, 1.0 - score / 100)
        result.reasoning_text = " | ".join(reasons)

        if score >= 65:
            result.signal_label = "Positive Momentum"
        elif score >= 50:
            result.signal_label = "Neutral"
        elif score >= 35:
            result.signal_label = "Wait for Confirmation"
        else:
            result.signal_label = "Negative Pressure"
