"""
On-demand AI analysis endpoints.
"""
from fastapi import APIRouter, HTTPException, BackgroundTasks
from pydantic import BaseModel
from typing import Optional, List
from orchestrator.orchestrator import run_analysis
import structlog
import psycopg2
from config import get_settings

logger = structlog.get_logger()

router = APIRouter(prefix="/api/v1/ai", tags=["analysis"])


class AnalysisRequest(BaseModel):
    symbol: str
    triggered_by: str = "manual"
    triggered_by_user_id: Optional[str] = None
    tenant_id: Optional[str] = None


@router.post("/analyze/{symbol}")
async def trigger_analysis(
    symbol: str,
    background_tasks: BackgroundTasks,
    run_id: Optional[str] = None,
):
    """
    Trigger on-demand analysis for a symbol (runs in background).
    If `run_id` is provided (e.g. when NestJS pre-created the ai_analysis_runs row),
    the orchestrator updates that row instead of creating a new one.
    """
    import uuid
    if not run_id:
        run_id = str(uuid.uuid4())
    background_tasks.add_task(
        run_analysis,
        symbol=symbol.upper(),
        run_id=run_id,
        triggered_by="manual",
    )
    return {"run_id": run_id, "symbol": symbol.upper(), "status": "queued"}


@router.post("/analyze-sync/{symbol}")
async def trigger_analysis_sync(symbol: str):
    """Trigger analysis and wait for result (for testing)."""
    try:
        result = run_analysis(symbol=symbol.upper(), triggered_by="manual")
        return result
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc))


@router.get("/social/{symbol}")
async def get_social_hype(symbol: str):
    """
    Returns the latest social hype score for a symbol.

    This is decision-support analysis only, not financial advice.
    All investments involve risk.
    """
    settings = get_settings()
    sym = symbol.upper()
    try:
        conn = psycopg2.connect(settings.database_url)
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT
                    symbol, score_date, post_count, positive_count,
                    negative_count, neutral_count, spam_count,
                    avg_sentiment, hype_score, volume_spike,
                    volume_spike_ratio, rumor_risk, rumor_risk_score,
                    rumor_risk_reason, signal_label, confidence_score,
                    created_at
                FROM social_hype_scores
                WHERE symbol = %s
                ORDER BY score_date DESC
                LIMIT 1
                """,
                (sym,),
            )
            row = cur.fetchone()

        conn.close()

        if not row:
            return {
                "symbol": sym,
                "signal_label": "No Data",
                "hype_score": None,
                "rumor_risk": False,
                "message": "No social hype data found for this symbol.",
                "disclaimer": (
                    "This is decision-support analysis only, not financial advice. "
                    "All investments involve risk."
                ),
            }

        (
            db_symbol, score_date, post_count, positive_count,
            negative_count, neutral_count, spam_count,
            avg_sentiment, hype_score, volume_spike,
            volume_spike_ratio, rumor_risk, rumor_risk_score,
            rumor_risk_reason, signal_label, confidence_score,
            created_at,
        ) = row

        return {
            "symbol": db_symbol,
            "score_date": str(score_date),
            "post_count": post_count,
            "positive_count": positive_count,
            "negative_count": negative_count,
            "neutral_count": neutral_count,
            "spam_count": spam_count,
            "avg_sentiment": float(avg_sentiment) if avg_sentiment is not None else None,
            "hype_score": float(hype_score) if hype_score is not None else None,
            "volume_spike": bool(volume_spike),
            "volume_spike_ratio": float(volume_spike_ratio) if volume_spike_ratio is not None else None,
            "rumor_risk": bool(rumor_risk),
            "rumor_risk_score": float(rumor_risk_score) if rumor_risk_score is not None else None,
            "rumor_risk_reason": rumor_risk_reason,
            "signal_label": signal_label,
            "confidence_score": float(confidence_score) if confidence_score is not None else None,
            "last_updated": created_at.isoformat() if created_at else None,
            "disclaimer": (
                "This is decision-support analysis only, not financial advice. "
                "All investments involve risk."
            ),
        }

    except Exception as exc:
        logger.error("get_social_hype_failed", symbol=sym, error=str(exc))
        raise HTTPException(status_code=500, detail=f"Failed to retrieve social hype data: {exc}")
