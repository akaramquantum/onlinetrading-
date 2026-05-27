"""
Base agent class for the EGX AI multi-agent orchestrator.
All agents inherit from this and implement the run() method.
"""
from __future__ import annotations
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Optional
import time


DECISION_LABELS = {
    "strong_watch": "Strong Watch",
    "watch": "Watch",
    "wait_confirmation": "Wait for Confirmation",
    "neutral": "Neutral",
    "high_risk": "High Risk",
    "avoid": "Avoid for Now",
    "positive_momentum": "Positive Momentum",
    "negative_pressure": "Negative Pressure",
    "rumor_risk": "Rumor Risk",
    "data_insufficient": "Data Insufficient",
}

DISCLAIMER = "This is decision-support analysis only, not financial advice. All investments involve risk."


@dataclass
class AgentResult:
    agent_name: str
    symbol: str
    status: str = "completed"  # completed | failed | skipped
    signal_label: str = "Data Insufficient"
    confidence_score: float = 0.0
    risk_score: float = 0.5
    reasoning_text: str = ""
    output_json: dict = field(default_factory=dict)
    model_name: str = "rule_based"
    model_version: str = "1.0"
    prompt_version: str = "1.0"
    prompt_tokens: int = 0
    completion_tokens: int = 0
    cost_usd: float = 0.0
    errors: Optional[str] = None
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    duration_ms: Optional[int] = None


class BaseAgent(ABC):
    name: str = "base"
    version: str = "1.0"

    def execute(self, symbol: str, context: dict) -> AgentResult:
        result = AgentResult(agent_name=self.name, symbol=symbol)
        result.started_at = datetime.utcnow()
        t0 = time.time()
        try:
            self._run(symbol, context, result)
        except Exception as exc:
            result.status = "failed"
            result.errors = str(exc)
            result.signal_label = "Data Insufficient"
            result.confidence_score = 0.0
        finally:
            result.completed_at = datetime.utcnow()
            result.duration_ms = int((time.time() - t0) * 1000)
        return result

    @abstractmethod
    def _run(self, symbol: str, context: dict, result: AgentResult) -> None:
        """Populate result in-place. Raise on hard failure."""
        ...
