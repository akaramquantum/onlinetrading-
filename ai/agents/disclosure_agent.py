"""
Analyzes recent official disclosures for the symbol.
Disclosures are high-trust signals — official EGX filings.
"""
from agents.base_agent import BaseAgent, AgentResult


POSITIVE_EVENT_TYPES = {"dividend", "rights_issue", "acquisition", "revenue_growth", "profit_up"}
NEGATIVE_EVENT_TYPES = {"capital_reduction", "loss", "lawsuit", "delisting_risk", "writedown"}
HIGH_IMPACT_EVENT_TYPES = {"earnings", "financial_statement", "mgmt_change", "capital_change"}


class DisclosureAgent(BaseAgent):
    name = "disclosure_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        disclosures = context.get("disclosures", [])
        if not disclosures:
            result.status = "skipped"
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No recent disclosures found."
            return

        recent = sorted(disclosures, key=lambda d: d.get("published_at", ""), reverse=True)[:5]
        total = len(disclosures)
        high_impact = [d for d in recent if (d.get("impact_score") or 0) >= 0.6]
        pos_events = [d for d in recent if d.get("event_type") in POSITIVE_EVENT_TYPES]
        neg_events = [d for d in recent if d.get("event_type") in NEGATIVE_EVENT_TYPES]

        score = 50.0
        reasons = [f"{total} disclosure(s) found in lookback window"]

        if pos_events:
            score += len(pos_events) * 10
            reasons.append(f"Positive events: {', '.join(d['event_type'] for d in pos_events[:3])}")
        if neg_events:
            score -= len(neg_events) * 12
            reasons.append(f"Risk events: {', '.join(d['event_type'] for d in neg_events[:3])}")
        if high_impact:
            reasons.append(f"{len(high_impact)} high-impact filing(s)")

        score = max(0.0, min(100.0, score))
        # Disclosures are official — high confidence
        result.confidence_score = min(0.95, 0.6 + (total * 0.05))
        result.risk_score = max(0.05, 1.0 - score / 100)
        result.output_json = {
            "total": total, "recent_count": len(recent),
            "high_impact": len(high_impact),
            "positive_events": len(pos_events),
            "negative_events": len(neg_events),
            "disclosure_ids": [d.get("id") for d in recent[:5]],
        }
        result.reasoning_text = " | ".join(reasons)

        if score >= 65:
            result.signal_label = "Strong Watch"
        elif score >= 50:
            result.signal_label = "Watch"
        elif score >= 35:
            result.signal_label = "Wait for Confirmation"
        else:
            result.signal_label = "High Risk"
