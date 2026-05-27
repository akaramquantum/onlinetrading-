"""
Aggregates signals from all other agents into a composite risk score.
"""
from agents.base_agent import BaseAgent, AgentResult


class RiskAgent(BaseAgent):
    name = "risk_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        agent_results = context.get("agent_results", {})
        scores = []
        risk_scores = []
        flags = []

        for agent_name, ar in agent_results.items():
            if ar and ar.get("status") == "completed":
                if ar.get("confidence_score") is not None:
                    scores.append(ar["confidence_score"])
                if ar.get("risk_score") is not None:
                    risk_scores.append(ar["risk_score"])

        if not risk_scores:
            result.status = "skipped"
            result.signal_label = "Data Insufficient"
            result.reasoning_text = "No agent results to aggregate risk from."
            return

        avg_risk = sum(risk_scores) / len(risk_scores)
        max_risk = max(risk_scores)
        agent_count = len(risk_scores)
        failed_count = sum(1 for ar in agent_results.values() if ar and ar.get("status") == "failed")

        # High individual agent risk escalates overall risk
        if max_risk > 0.8:
            flags.append("At least one agent flagged very high risk")
            avg_risk = max(avg_risk, 0.7)
        if failed_count > 2:
            flags.append(f"{failed_count} agents failed — low data coverage")
            avg_risk = min(avg_risk + 0.1, 1.0)

        avg_confidence = sum(scores) / len(scores) if scores else 0.3

        result.output_json = {
            "avg_risk": round(avg_risk, 3),
            "max_risk": round(max_risk, 3),
            "avg_confidence": round(avg_confidence, 3),
            "agents_contributing": agent_count,
            "agents_failed": failed_count,
            "flags": flags,
        }
        result.risk_score = round(avg_risk, 3)
        result.confidence_score = round(avg_confidence, 3)
        result.reasoning_text = f"Risk aggregated from {agent_count} agents. avg_risk={avg_risk:.2f}" + (f" | Flags: {'; '.join(flags)}" if flags else "")

        if avg_risk >= 0.7:
            result.signal_label = "High Risk"
        elif avg_risk >= 0.5:
            result.signal_label = "Wait for Confirmation"
        else:
            result.signal_label = "Watch"
