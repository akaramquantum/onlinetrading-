"""
Safety check agent — ensures output complies with AI safety wording rules.
Flags if any sub-agent is about to produce unsafe trading language.
"""
from agents.base_agent import BaseAgent, AgentResult

UNSAFE_PHRASES = [
    "buy now", "sell now", "guaranteed", "risk-free", "sure winner",
    "definitely rise", "definitely fall", "certain profit", "100% safe",
]


class ComplianceAgent(BaseAgent):
    name = "compliance_agent"

    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        agent_results = context.get("agent_results", {})
        violations = []

        for agent_name, ar in agent_results.items():
            if not ar:
                continue
            text = (ar.get("reasoning_text") or "").lower()
            for phrase in UNSAFE_PHRASES:
                if phrase in text:
                    violations.append(f"{agent_name}: contains '{phrase}'")

        result.output_json = {
            "violations": violations,
            "agents_checked": list(agent_results.keys()),
            "disclaimer": "This is decision-support analysis only, not financial advice. All investments involve risk.",
        }
        result.confidence_score = 1.0
        result.risk_score = 0.0 if not violations else 0.8

        if violations:
            result.signal_label = "High Risk"
            result.reasoning_text = f"Compliance violations found: {'; '.join(violations)}"
        else:
            result.signal_label = "Watch"
            result.reasoning_text = "Output complies with AI safety wording rules."
