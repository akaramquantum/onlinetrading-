"""
EGX AI Orchestrator — coordinates all agents, aggregates results,
writes ai_analysis_runs + agent_outputs to the DB.
"""
from __future__ import annotations
import uuid
import json
import structlog
from datetime import datetime, date, timedelta
from typing import Optional
from config import get_settings
import psycopg2
import psycopg2.extras

from agents.market_data_agent import MarketDataAgent
from agents.technical_agent import TechnicalAgent
from agents.news_agent import NewsAgent
from agents.disclosure_agent import DisclosureAgent
from agents.social_agent import SocialAgent
from agents.risk_agent import RiskAgent
from agents.compliance_agent import ComplianceAgent
from agents.summary_agent import SummaryAgent

logger = structlog.get_logger()


def get_db_conn():
    settings = get_settings()
    return psycopg2.connect(settings.database_url)


def _fetch_context(conn, symbol: str) -> dict:
    """Load all available data for the symbol from the DB."""
    context: dict = {}
    sym = symbol.upper()

    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        # Latest price
        cur.execute(
            "SELECT close, last, open, high, low, change, change_pct, volume FROM price_daily "
            "WHERE symbol=%s ORDER BY session_date DESC LIMIT 1",
            (sym,),
        )
        row = cur.fetchone()
        if row:
            # Load 20-day avg volume
            cur.execute(
                "SELECT AVG(volume::float) as avg_vol FROM price_daily "
                "WHERE symbol=%s AND session_date >= NOW()-INTERVAL '20 days'",
                (sym,),
            )
            vol_row = cur.fetchone()
            price_data = dict(row)
            price_data["avg_volume_20"] = float(vol_row["avg_vol"] or 0) if vol_row else 0
            context["price"] = price_data
            context["price_snapshot_date"] = str(date.today())

        # Technical indicators
        cur.execute(
            "SELECT * FROM technical_indicators WHERE symbol=%s ORDER BY session_date DESC LIMIT 1",
            (sym,),
        )
        ind = cur.fetchone()
        if ind:
            context["indicators"] = dict(ind)
            context["indicator_date"] = str(ind["session_date"])

        # Recent news (30 days)
        cur.execute(
            """
            SELECT na.id, na.sentiment, na.impact_score, na.is_official, na.published_at, na.title
            FROM news_articles na
            JOIN news_article_symbols nas ON nas.article_id = na.id
            WHERE nas.symbol=%s AND na.published_at >= NOW()-INTERVAL '30 days'
            ORDER BY na.published_at DESC LIMIT 20
            """,
            (sym,),
        )
        context["news_articles"] = [dict(r) for r in cur.fetchall()]
        context["news_article_ids"] = [str(r["id"]) for r in context["news_articles"]]

        # Recent disclosures (60 days)
        cur.execute(
            """
            SELECT d.id, d.symbol, d.event_type, d.impact_score, d.published_at, d.is_official
            FROM disclosures d
            WHERE d.symbol=%s AND d.published_at >= NOW()-INTERVAL '60 days'
            ORDER BY d.published_at DESC LIMIT 10
            """,
            (sym,),
        )
        context["disclosures"] = [dict(r) for r in cur.fetchall()]
        context["disclosure_ids"] = [str(r["id"]) for r in context["disclosures"]]

        # Social hype score (latest)
        cur.execute(
            """
            SELECT hype_score, rumor_risk, rumor_risk_score, rumor_risk_reason,
                   signal_label, post_count, avg_sentiment, volume_spike,
                   volume_spike_ratio, confidence_score, score_date
            FROM social_hype_scores
            WHERE symbol=%s ORDER BY score_date DESC LIMIT 1
            """,
            (sym,),
        )
        social_row = cur.fetchone()
        if social_row:
            context["social_hype"] = dict(social_row)

    return context


def _save_run(conn, run_id: str, symbol: str, triggered_by: str = "scheduled",
              triggered_by_user_id: Optional[str] = None, tenant_id: Optional[str] = None) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO ai_analysis_runs (id, symbol, triggered_by, triggered_by_user_id,
                tenant_id, status, started_at, created_at, updated_at)
            VALUES (%s, %s, %s, %s, %s, 'running', NOW(), NOW(), NOW())
            ON CONFLICT (id) DO UPDATE SET status='running', started_at=NOW(), updated_at=NOW()
            """,
            (run_id, symbol, triggered_by, triggered_by_user_id, tenant_id),
        )
    conn.commit()


def _save_agent_output(conn, run_id: str, result) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO agent_outputs (
                id, run_id, symbol, agent_name, status,
                started_at, completed_at, duration_ms,
                signal_label, confidence_score, risk_score,
                output_json, reasoning_text,
                model_name, model_version, prompt_version,
                prompt_tokens, completion_tokens, cost_usd,
                errors, created_at
            ) VALUES (
                gen_random_uuid(), %s, %s, %s, %s,
                %s, %s, %s,
                %s, %s, %s,
                %s, %s,
                %s, %s, %s,
                %s, %s, %s,
                %s, NOW()
            )
            """,
            (
                run_id, result.symbol, result.agent_name, result.status,
                result.started_at, result.completed_at, result.duration_ms,
                result.signal_label, result.confidence_score, result.risk_score,
                json.dumps(result.output_json), result.reasoning_text,
                result.model_name, result.model_version, result.prompt_version,
                result.prompt_tokens, result.completion_tokens, result.cost_usd,
                result.errors,
            ),
        )
    conn.commit()


def _finalize_run(conn, run_id: str, summary_result, context: dict,
                  agents_run: int, agents_failed: int) -> None:
    out = summary_result.output_json or {}
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE ai_analysis_runs SET
                status='completed', completed_at=NOW(),
                duration_ms=EXTRACT(EPOCH FROM (NOW()-started_at))*1000,
                final_label=%s, final_score=%s,
                confidence_score=%s, risk_score=%s,
                summary_en=%s,
                reasons=%s, warnings=%s, monitor_conditions=%s,
                price_snapshot_date=%s, indicator_date=%s,
                news_article_ids=%s, disclosure_ids=%s,
                agents_run=%s, agents_failed=%s,
                updated_at=NOW()
            WHERE id=%s
            """,
            (
                out.get("final_label"), out.get("final_score"),
                out.get("confidence_score"), out.get("risk_score"),
                summary_result.reasoning_text,
                out.get("reasons", []), out.get("warnings", []),
                out.get("monitor_conditions", []),
                context.get("price_snapshot_date"),
                context.get("indicator_date"),
                context.get("news_article_ids", []),
                context.get("disclosure_ids", []),
                agents_run, agents_failed,
                run_id,
            ),
        )
    conn.commit()


def _fail_run(conn, run_id: str, error: str) -> None:
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE ai_analysis_runs SET status='failed', completed_at=NOW(), errors=%s, updated_at=NOW() WHERE id=%s",
            (error, run_id),
        )
    conn.commit()


def run_analysis(
    symbol: str,
    run_id: Optional[str] = None,
    triggered_by: str = "scheduled",
    triggered_by_user_id: Optional[str] = None,
    tenant_id: Optional[str] = None,
) -> dict:
    """
    Main orchestrator entry point.
    Returns a dict with run_id, symbol, final_label, confidence, risk.
    """
    if not run_id:
        run_id = str(uuid.uuid4())

    sym = symbol.upper()
    logger.info("orchestrator_start", symbol=sym, run_id=run_id)
    conn = get_db_conn()

    try:
        _save_run(conn, run_id, sym, triggered_by, triggered_by_user_id, tenant_id)

        # Load context from DB
        context = _fetch_context(conn, sym)
        logger.info("context_loaded", symbol=sym,
                    has_price=bool(context.get("price")),
                    has_indicators=bool(context.get("indicators")),
                    news_count=len(context.get("news_articles", [])),
                    disclosure_count=len(context.get("disclosures", [])))

        # Run agents in order (independent agents first, then aggregators)
        agents = [
            MarketDataAgent(),
            TechnicalAgent(),
            NewsAgent(),
            DisclosureAgent(),
            SocialAgent(),
        ]

        agent_results: dict = {}
        agents_run = 0
        agents_failed = 0

        for agent in agents:
            result = agent.execute(sym, context)
            agent_results[agent.name] = {
                "status": result.status,
                "signal_label": result.signal_label,
                "confidence_score": result.confidence_score,
                "risk_score": result.risk_score,
                "reasoning_text": result.reasoning_text,
                "output_json": result.output_json,
            }
            _save_agent_output(conn, run_id, result)
            agents_run += 1
            if result.status == "failed":
                agents_failed += 1
            logger.info("agent_done", agent=agent.name, label=result.signal_label, status=result.status)

        # Aggregator agents (need all previous results in context)
        context["agent_results"] = agent_results

        for agent in [RiskAgent(), ComplianceAgent()]:
            result = agent.execute(sym, context)
            agent_results[agent.name] = {
                "status": result.status,
                "signal_label": result.signal_label,
                "confidence_score": result.confidence_score,
                "risk_score": result.risk_score,
                "reasoning_text": result.reasoning_text,
                "output_json": result.output_json,
            }
            _save_agent_output(conn, run_id, result)
            agents_run += 1
            if result.status == "failed":
                agents_failed += 1
            context["agent_results"] = agent_results

        # Final summary
        summary_agent = SummaryAgent()
        summary_result = summary_agent.execute(sym, context)
        _save_agent_output(conn, run_id, summary_result)
        agents_run += 1

        _finalize_run(conn, run_id, summary_result, context, agents_run, agents_failed)

        final_label = summary_result.output_json.get("final_label", "Data Insufficient")
        logger.info("orchestrator_done", symbol=sym, run_id=run_id,
                    label=final_label, agents=agents_run)

        return {
            "run_id": run_id, "symbol": sym, "status": "completed",
            "final_label": final_label,
            "final_score": summary_result.output_json.get("final_score"),
            "confidence_score": summary_result.confidence_score,
            "risk_score": summary_result.risk_score,
        }

    except Exception as exc:
        logger.error("orchestrator_failed", symbol=sym, run_id=run_id, error=str(exc))
        _fail_run(conn, run_id, str(exc))
        raise
    finally:
        conn.close()
