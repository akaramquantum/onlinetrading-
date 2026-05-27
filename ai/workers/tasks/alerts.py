"""
Alert rule evaluator — runs every 10 minutes.
Reads all active alert rules, evaluates against latest market data,
writes alert_delivery_logs, and sends email notifications.

Supported rule types:
  price_above      — conditions: { threshold: float }
  price_below      — conditions: { threshold: float }
  volume_spike     — conditions: { ratio: float }   (default 2.0)
  rsi_oversold     — conditions: { threshold: float } (default 30)
  rsi_overbought   — conditions: { threshold: float } (default 70)
  ai_label_change  — conditions: { watch_labels: [str] }
  disclosure_detected — conditions: {} (any new disclosure in last run window)
"""

import structlog
import json
import uuid
from datetime import datetime, timedelta
from celery import Task
from workers.celery_app import celery_app
from config import get_settings
from utils.email import send_alert_email, build_alert_html
import psycopg2
import psycopg2.extras

logger = structlog.get_logger()

DISCLAIMER = "This is decision-support analysis only, not financial advice. All investments involve risk."


def get_db_conn():
    settings = get_settings()
    return psycopg2.connect(settings.database_url)


def _load_active_rules(conn) -> list:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            """
            SELECT ar.id, ar.tenant_id, ar.user_id, ar.name, ar.symbol,
                   ar.rule_type, ar.conditions, ar.last_triggered_at,
                   u.email as user_email
            FROM alert_rules ar
            JOIN users u ON u.id = ar.user_id
            WHERE ar.is_active = true
            ORDER BY ar.created_at
            """
        )
        return [dict(r) for r in cur.fetchall()]


def _get_latest_price(conn, symbol: str) -> dict:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            "SELECT close, last, volume, change_pct FROM price_daily "
            "WHERE symbol=%s ORDER BY session_date DESC LIMIT 1",
            (symbol,),
        )
        row = cur.fetchone()
        return dict(row) if row else {}


def _get_latest_indicators(conn, symbol: str) -> dict:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            "SELECT rsi14, vol_spike, vol_spike_ratio, avg_vol20 FROM technical_indicators "
            "WHERE symbol=%s ORDER BY session_date DESC LIMIT 1",
            (symbol,),
        )
        row = cur.fetchone()
        return dict(row) if row else {}


def _get_latest_ai_label(conn, symbol: str) -> str | None:
    with conn.cursor() as cur:
        cur.execute(
            "SELECT final_label FROM ai_analysis_runs "
            "WHERE symbol=%s AND status='completed' ORDER BY created_at DESC LIMIT 1",
            (symbol,),
        )
        row = cur.fetchone()
        return row[0] if row else None


def _get_recent_disclosures(conn, symbol: str, since: datetime) -> list:
    with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
        cur.execute(
            "SELECT id, title, published_at FROM disclosures "
            "WHERE symbol=%s AND published_at >= %s ORDER BY published_at DESC LIMIT 5",
            (symbol, since),
        )
        return [dict(r) for r in cur.fetchall()]


def _already_triggered_recently(rule: dict, cooldown_hours: int = 4) -> bool:
    """Prevent spam — skip if triggered within cooldown window."""
    if not rule.get("last_triggered_at"):
        return False
    delta = datetime.utcnow() - rule["last_triggered_at"].replace(tzinfo=None)
    return delta < timedelta(hours=cooldown_hours)


def _write_delivery_log(conn, rule: dict, trigger_value: float, trigger_detail: str,
                        channel: str, status: str, error: str = None) -> str:
    log_id = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            """
            INSERT INTO alert_delivery_logs
              (id, rule_id, tenant_id, user_id, symbol, rule_type,
               trigger_value, trigger_detail, channel, status,
               sent_at, error_message, created_at)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                    CASE WHEN %s='sent' THEN NOW() ELSE NULL END,
                    %s, NOW())
            """,
            (
                log_id, rule["id"], rule["tenant_id"], rule["user_id"],
                rule.get("symbol", ""), rule["rule_type"],
                trigger_value, trigger_detail, channel, status,
                status, error,
            ),
        )
        cur.execute(
            "UPDATE alert_rules SET last_triggered_at=NOW() WHERE id=%s",
            (rule["id"],),
        )
    conn.commit()
    return log_id


def _evaluate_rule(conn, rule: dict, price: dict, indicators: dict,
                   ai_label: str | None, recent_disclosures: list) -> tuple[bool, float, str]:
    """
    Returns (triggered, trigger_value, trigger_detail).
    """
    conditions = rule.get("conditions") or {}
    if isinstance(conditions, str):
        conditions = json.loads(conditions)

    rt = rule["rule_type"]

    if rt == "price_above":
        threshold = float(conditions.get("threshold", 0))
        price_val = float(price.get("close") or price.get("last") or 0)
        if price_val > threshold:
            return True, price_val, f"Price {price_val:.2f} exceeded threshold {threshold:.2f}"

    elif rt == "price_below":
        threshold = float(conditions.get("threshold", 0))
        price_val = float(price.get("close") or price.get("last") or 0)
        if price_val > 0 and price_val < threshold:
            return True, price_val, f"Price {price_val:.2f} fell below threshold {threshold:.2f}"

    elif rt == "volume_spike":
        ratio_threshold = float(conditions.get("ratio", 2.0))
        if indicators.get("vol_spike") and float(indicators.get("vol_spike_ratio") or 0) >= ratio_threshold:
            ratio = float(indicators["vol_spike_ratio"])
            return True, ratio, f"Volume spike detected: {ratio:.1f}x average volume"

    elif rt == "rsi_oversold":
        threshold = float(conditions.get("threshold", 30))
        rsi = indicators.get("rsi14")
        if rsi is not None and float(rsi) <= threshold:
            return True, float(rsi), f"RSI {float(rsi):.1f} entered oversold zone (≤{threshold})"

    elif rt == "rsi_overbought":
        threshold = float(conditions.get("threshold", 70))
        rsi = indicators.get("rsi14")
        if rsi is not None and float(rsi) >= threshold:
            return True, float(rsi), f"RSI {float(rsi):.1f} entered overbought zone (≥{threshold})"

    elif rt == "ai_label_change":
        watch_labels = conditions.get("watch_labels", ["High Risk", "Strong Watch"])
        if ai_label and ai_label in watch_labels:
            return True, 0.0, f"AI analysis label is now: {ai_label}"

    elif rt == "disclosure_detected":
        if recent_disclosures:
            titles = "; ".join(d.get("title", "")[:60] for d in recent_disclosures[:2])
            return True, float(len(recent_disclosures)), f"{len(recent_disclosures)} new disclosure(s): {titles}"

    return False, 0.0, ""


@celery_app.task(
    name="workers.tasks.alerts.evaluate_alert_rules",
    bind=True,
    max_retries=2,
    queue="queue.alerts",
)
def evaluate_alert_rules(self: Task):
    """Evaluate all active alert rules and fire notifications."""
    conn = get_db_conn()
    try:
        rules = _load_active_rules(conn)
        logger.info("alert_eval_start", rule_count=len(rules))

        triggered_count = 0
        checked_count = 0
        now = datetime.utcnow()
        # Window must be ≥ beat interval (10 min) with margin for clock skew + job duration.
        # 30 min ensures no disclosure is missed between consecutive runs of evaluate_alert_rules.
        disclosure_window = now - timedelta(minutes=30)

        for rule in rules:
            symbol = rule.get("symbol")
            if not symbol:
                continue

            if _already_triggered_recently(rule):
                logger.debug("alert_cooldown_skip", rule_id=rule["id"], symbol=symbol)
                continue

            price = _get_latest_price(conn, symbol)
            indicators = _get_latest_indicators(conn, symbol)
            ai_label = _get_latest_ai_label(conn, symbol)
            recent_disclosures = _get_recent_disclosures(conn, symbol, disclosure_window)

            triggered, trigger_value, trigger_detail = _evaluate_rule(
                conn, rule, price, indicators, ai_label, recent_disclosures
            )
            checked_count += 1

            if not triggered:
                continue

            triggered_count += 1
            logger.info("alert_triggered", rule_id=rule["id"], symbol=symbol,
                        rule_type=rule["rule_type"], detail=trigger_detail)

            # Write in-app delivery log
            _write_delivery_log(conn, rule, trigger_value, trigger_detail,
                                channel="in_app", status="sent")

            # Send email notification
            user_email = rule.get("user_email")
            if user_email:
                subject = f"EGX Alert: {rule['name']} — {symbol}"
                body_text = (
                    f"Alert triggered for {symbol}\n"
                    f"Rule: {rule['name']}\n"
                    f"Type: {rule['rule_type'].replace('_', ' ').title()}\n"
                    f"Detail: {trigger_detail}\n"
                )
                html = build_alert_html(
                    symbol=symbol,
                    rule_name=rule["name"],
                    rule_type=rule["rule_type"],
                    trigger_detail=trigger_detail,
                    trigger_value=trigger_value if trigger_value else None,
                )
                email_ok = send_alert_email(user_email, subject, body_text, html)
                email_status = "sent" if email_ok else "failed"
                _write_delivery_log(conn, rule, trigger_value, trigger_detail,
                                    channel="email", status=email_status)

        logger.info("alert_eval_done", checked=checked_count, triggered=triggered_count)
        return {"status": "success", "checked": checked_count, "triggered": triggered_count}

    except Exception as exc:
        logger.error("alert_eval_failed", error=str(exc))
        raise self.retry(exc=exc, countdown=60) from exc
    finally:
        conn.close()
