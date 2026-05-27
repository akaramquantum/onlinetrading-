"""
Summary agent — aggregates all agent outputs into a final decision.
Uses LLM if available for natural language explanation, otherwise uses template.
"""
from __future__ import annotations
from agents.base_agent import BaseAgent, AgentResult, DISCLAIMER
from config import get_settings
import json


LABEL_WEIGHTS = {
    "Strong Watch": 85, "Watch": 65, "Positive Momentum": 75,
    "Wait for Confirmation": 50, "Neutral": 50,
    "Negative Pressure": 35, "High Risk": 20, "Avoid for Now": 15,
    "Rumor Risk": 30, "Data Insufficient": 50,
}

AGENT_WEIGHTS = {
    "technical_agent": 0.25,
    "market_data_agent": 0.20,
    "disclosure_agent": 0.25,
    "news_agent": 0.15,
    "risk_agent": 0.15,
}

FINAL_LABEL_THRESHOLDS = [
    (75, "Strong Watch"),
    (62, "Watch"),
    (55, "Positive Momentum"),
    (48, "Wait for Confirmation"),
    (40, "Negative Pressure"),
    (28, "High Risk"),
    (0,  "Avoid for Now"),
]


class SummaryAgent(BaseAgent):
    name = "summary_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        agent_results = context.get("agent_results", {})
        settings = get_settings()

        # Weighted score aggregation
        total_weight = 0.0
        weighted_score = 0.0
        reasons = []
        warnings = []
        monitor_conditions = []

        for agent_name, ar in agent_results.items():
            if not ar or ar.get("status") != "completed":
                continue
            label = ar.get("signal_label", "Data Insufficient")
            weight = AGENT_WEIGHTS.get(agent_name, 0.1)
            label_score = LABEL_WEIGHTS.get(label, 50)
            weighted_score += label_score * weight
            total_weight += weight

            reasoning = ar.get("reasoning_text", "")
            if reasoning:
                reasons.append(f"{agent_name.replace('_agent', '').replace('_', ' ').title()}: {reasoning[:200]}")

        if total_weight == 0:
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No agent data available."
            result.confidence_score = 0.0
            result.risk_score = 0.5
            result.output_json = {"final_score": 50, "disclaimer": DISCLAIMER}
            return

        final_score = weighted_score / total_weight
        risk_agent = agent_results.get("risk_agent", {})
        risk_score = (risk_agent.get("risk_score") or 0.5) if risk_agent else 0.5
        confidence_score = min(0.9, total_weight * 0.8)

        # Determine final label
        final_label = "Neutral"
        for threshold, label in FINAL_LABEL_THRESHOLDS:
            if final_score >= threshold:
                final_label = label
                break

        # Override: compliance violations → High Risk
        compliance = agent_results.get("compliance_agent", {})
        if compliance and compliance.get("output_json", {}).get("violations"):
            final_label = "High Risk"
            warnings.append("Compliance flags raised — output requires review")

        # High risk override
        if risk_score >= 0.7:
            if final_label in ("Strong Watch", "Watch", "Positive Momentum"):
                final_label = "Wait for Confirmation"
                warnings.append("High aggregate risk score — label downgraded to Wait for Confirmation")

        # Monitor conditions
        tech = agent_results.get("technical_agent", {})
        if tech and tech.get("output_json", {}).get("vol_spike"):
            monitor_conditions.append("Volume spike detected — monitor for continuation or reversal")
        if tech and tech.get("output_json", {}).get("rsi14") and float(tech["output_json"].get("rsi14") or 50) > 65:
            monitor_conditions.append("RSI elevated — watch for overbought pullback")
        disc = agent_results.get("disclosure_agent", {})
        if disc and disc.get("output_json", {}).get("high_impact", 0) > 0:
            monitor_conditions.append("High-impact disclosure in window — track follow-up filings")

        # Summary text (template-based, LLM optional)
        summary_en = self._build_summary(symbol, final_label, final_score, reasons, warnings)

        result.signal_label = final_label
        result.confidence_score = round(confidence_score, 3)
        result.risk_score = round(risk_score, 3)
        result.reasoning_text = summary_en
        result.output_json = {
            "final_score": round(final_score, 1),
            "final_label": final_label,
            "confidence_score": round(confidence_score, 3),
            "risk_score": round(risk_score, 3),
            "reasons": reasons[:6],
            "warnings": warnings,
            "monitor_conditions": monitor_conditions,
            "disclaimer": DISCLAIMER,
            "agents_used": list(agent_results.keys()),
        }

    def _build_summary(self, symbol: str, label: str, score: float, reasons: list, warnings: list) -> str:
        lines = [
            f"Analysis for {symbol}: {label} (score {score:.1f}/100).",
        ]
        if reasons:
            lines.append("Key signals: " + "; ".join(reasons[:3]) + ".")
        if warnings:
            lines.append("Warnings: " + "; ".join(warnings) + ".")
        lines.append(DISCLAIMER)
        return " ".join(lines)
