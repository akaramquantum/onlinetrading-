"""
Social Agent — reads SocialHypeScore for the symbol and produces a social signal.
Uses only legal public data; high hype without disclosure → Rumor Risk.
"""
from __future__ import annotations
from agents.base_agent import BaseAgent, AgentResult


class SocialAgent(BaseAgent):
    name = "social_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        hype = context.get("social_hype")
        if not hype:
            result.signal_label = "Data Insufficient"
            result.confidence_score = 0.0
            result.risk_score = 0.3
            result.reasoning_text = "No social intelligence data available for this symbol."
            result.output_json = {"source": "social_agent", "data_available": False}
            return

        hype_score = float(hype.get("hype_score") or 0)
        rumor_risk = bool(hype.get("rumor_risk", False))
        rumor_risk_score = float(hype.get("rumor_risk_score") or 0)
        signal_label = hype.get("signal_label", "Normal")
        post_count = int(hype.get("post_count") or 0)
        avg_sentiment = float(hype.get("avg_sentiment") or 0)
        rumor_reason = hype.get("rumor_risk_reason", "")

        # Map social signal to decision label
        if rumor_risk:
            result.signal_label = "Rumor Risk"
            result.risk_score = min(0.5 + rumor_risk_score / 200, 0.95)
            result.confidence_score = 0.6
        elif hype_score > 70:
            result.signal_label = "Needs Official Confirmation"
            result.risk_score = 0.55
            result.confidence_score = 0.55
        elif hype_score > 45:
            result.signal_label = "Watch"
            result.risk_score = 0.35
            result.confidence_score = 0.5
        elif avg_sentiment > 0.2:
            result.signal_label = "Positive Momentum"
            result.risk_score = 0.25
            result.confidence_score = 0.45
        elif avg_sentiment < -0.2:
            result.signal_label = "Negative Pressure"
            result.risk_score = 0.5
            result.confidence_score = 0.45
        else:
            result.signal_label = "Neutral"
            result.risk_score = 0.3
            result.confidence_score = 0.4

        # Cap confidence by post count (low volume = less reliable)
        if post_count < 5:
            result.confidence_score *= 0.6
            result.reasoning_text = (
                f"Limited social data ({post_count} posts). "
                f"Hype score: {hype_score:.0f}/100. "
                f"Average sentiment: {avg_sentiment:+.2f}. "
                "Confidence reduced due to low post volume. "
            )
        else:
            result.reasoning_text = (
                f"Social analysis based on {post_count} posts. "
                f"Hype score: {hype_score:.0f}/100. "
                f"Average sentiment: {avg_sentiment:+.2f}. "
            )

        if rumor_risk:
            result.reasoning_text += f"RUMOR RISK: {rumor_reason}. "

        result.reasoning_text += (
            "Social signals are supplementary — official disclosures take priority. "
            "This is decision-support analysis only, not financial advice."
        )

        result.output_json = {
            "source": "social_agent",
            "hype_score": hype_score,
            "rumor_risk": rumor_risk,
            "rumor_risk_score": rumor_risk_score,
            "signal_label": signal_label,
            "post_count": post_count,
            "avg_sentiment": avg_sentiment,
            "data_available": True,
        }
