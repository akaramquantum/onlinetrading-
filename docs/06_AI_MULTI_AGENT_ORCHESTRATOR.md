# 06 — AI Multi-Agent Orchestrator

## Goal

Build an AI investment-intelligence committee that produces explainable, source-backed, risk-aware decision-support outputs.

The system must not produce direct guaranteed trading instructions.

## Orchestrator Overview

```text
Analysis Request / Scheduled Trigger
  ↓
Context Builder
  ↓
Agent Planner
  ↓
Parallel Agent Execution
  ↓
Agent Output Validation
  ↓
Conflict Resolver
  ↓
Decision Scoring
  ↓
Compliance Guard
  ↓
Final Summary
  ↓
Save Audit + Timeline + Alerts
```

## Trigger Types

- User requests symbol analysis.
- Scheduled market scan.
- Price spike.
- Volume spike.
- New disclosure.
- High-impact news.
- Social hype spike.
- Watchlist alert condition.
- End-of-day summary.
- Pre-market preparation.

## Agents

### 1. Market Data Agent

Input:

- Price data.
- Volume.
- Turnover.
- Trades.
- Index performance.
- Sector performance.

Output:

- Price action classification.
- Liquidity score.
- Abnormal movement.
- Market-relative strength.
- Data quality warning.

### 2. Technical Analysis Agent

Input:

- OHLCV.
- Indicators.
- Historical price.

Output:

- Trend.
- Support/resistance.
- RSI status.
- MACD status.
- Moving average status.
- Breakout/breakdown.
- False breakout risk.
- Volatility risk.

### 3. News Agent

Input:

- Latest linked news.
- News clusters.
- Source trust scores.

Output:

- News sentiment.
- Event classification.
- Impact score.
- Summary.
- Key facts.
- Confirmation level.

### 4. Disclosure Agent

Input:

- EGX disclosures.
- Financial statements.
- Official documents.

Output:

- Official event type.
- Impact score.
- Extracted key numbers.
- Materiality.
- Official confirmation strength.

### 5. Social Sentiment Agent

Input:

- Aggregated social signals.
- Mention spikes.
- Top keywords.

Output:

- Sentiment.
- Hype.
- Fear.
- Rumor risk.
- Pump risk.

### 6. Macro Agent

Input:

- Interest rates.
- FX.
- Inflation.
- Gold.
- Sector macro news.

Output:

- Macro risk.
- Sector impact.
- Broad market context.

### 7. Risk Agent

Input:

- All previous agent outputs.
- Liquidity.
- Volatility.
- News quality.
- Social risk.
- Technical risk.

Output:

- Risk score.
- Risk level.
- Main risk factors.
- Invalidating conditions.
- Monitoring points.

### 8. Contrarian Agent

Input:

- Proposed positive/negative thesis.

Output:

- Counterarguments.
- False signal probability.
- What could invalidate the signal.
- Caution notes.

### 9. Backtesting Agent

Input:

- Similar historical signals.
- Strategy rules.
- Symbol history.

Output:

- Historical win rate.
- Average return.
- Max drawdown.
- Sample size.
- Limitations.

### 10. Compliance Agent

Input:

- Draft final response.

Output:

- Safe wording.
- Removed prohibited phrases.
- Disclaimer added.
- No guarantee check.
- No direct order instruction.

### 11. Decision Summary Agent

Input:

- Validated agent outputs.

Output:

- Final label.
- Human-readable explanation.
- Timeline summary.
- Key reasons.
- Risks.
- Next monitoring conditions.

## Agent Output Schema

```json
{
  "agent_name": "technical_agent",
  "analysis_id": "uuid",
  "symbol": "COMI",
  "status": "success",
  "confidence_score": 84,
  "risk_score": 42,
  "output": {},
  "evidence": [
    {
      "source_type": "price_data",
      "source_id": "uuid",
      "timestamp": "2026-05-18T10:00:00+03:00"
    }
  ],
  "model_name": "gpt-or-local-model",
  "model_version": "version",
  "prompt_version": "v1.0.0",
  "started_at": "timestamp",
  "completed_at": "timestamp",
  "errors": []
}
```

## Final Decision Schema

```json
{
  "symbol": "COMI",
  "final_label": "Watch",
  "final_score": 76,
  "confidence_score": 82,
  "risk_score": 48,
  "time_horizon": "short-term",
  "reasons": [
    "Volume above average",
    "Positive official disclosure",
    "Price near breakout level"
  ],
  "risks": [
    "RSI close to overbought",
    "Market index weak"
  ],
  "monitoring_conditions": [
    "Confirm close above resistance",
    "Check next disclosure",
    "Watch volume sustainability"
  ],
  "disclaimer": "Decision-support analysis only, not financial advice."
}
```

## Conflict Resolution

Examples:

### News positive but technical weak

Final label:

- Wait for Confirmation.

### Social hype high but no official disclosure

Final label:

- Rumor Risk.

### Technical breakout but low volume

Final label:

- Weak Breakout / Needs Volume Confirmation.

### Strong disclosure and strong volume but high RSI

Final label:

- Strong Watch with High Volatility Risk.

## Scoring Model

Default weights:

```text
Technical Score: 25%
Volume/Liquidity Score: 20%
Official Disclosure Score: 20%
News Score: 15%
Social Score: 10%
Macro Score: 5%
Contrarian Adjustment: -5% to -15%
Risk Adjustment: -5% to -25%
```

## Prompt Versioning

Every agent prompt must have:

- Prompt name.
- Prompt version.
- Change log.
- Expected output schema.
- Validation rules.

## Model Abstraction

Support:

- OpenAI.
- Gemini.
- Local LLM.
- FinBERT-like sentiment model.
- Arabic sentiment classifier.

Do not hardcode one provider.

## AI Audit

Every run must save:

- Input snapshot.
- Agent plan.
- Agent outputs.
- Final decision.
- Model versions.
- Prompt versions.
- Errors.
- Cost.
- Latency.
- Timeline event.
