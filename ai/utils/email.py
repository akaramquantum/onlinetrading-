"""
Email delivery utility using smtplib.
All alert emails include the mandatory AI disclaimer.
"""
import smtplib
import ssl
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from config import get_settings
import structlog

logger = structlog.get_logger()

DISCLAIMER = "This is decision-support analysis only, not financial advice. All investments involve risk."


def send_alert_email(to_email: str, subject: str, body_text: str, body_html: str = None) -> bool:
    """
    Send an alert notification email.
    Returns True on success, False on failure.
    Always appends disclaimer.
    """
    settings = get_settings()
    if not settings.smtp_pass:
        logger.warning("smtp_not_configured", reason="SMTP_PASS not set")
        return False

    full_text = f"{body_text}\n\n---\n{DISCLAIMER}"
    full_html = body_html or f"<p>{body_text.replace(chr(10), '<br>')}</p><hr><p><small>{DISCLAIMER}</small></p>"

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = settings.smtp_from
    msg["To"] = to_email
    msg.attach(MIMEText(full_text, "plain"))
    msg.attach(MIMEText(full_html, "html"))

    try:
        context = ssl.create_default_context()
        with smtplib.SMTP(settings.smtp_host, settings.smtp_port, timeout=15) as server:
            server.ehlo()
            server.starttls(context=context)
            server.login(settings.smtp_user, settings.smtp_pass)
            server.sendmail(settings.smtp_from, [to_email], msg.as_string())
        logger.info("alert_email_sent", to=to_email, subject=subject)
        return True
    except Exception as exc:
        logger.error("alert_email_failed", to=to_email, error=str(exc))
        return False


def build_alert_html(symbol: str, rule_name: str, rule_type: str,
                     trigger_detail: str, trigger_value: float = None) -> str:
    value_line = f"<p><strong>Value:</strong> {trigger_value}</p>" if trigger_value is not None else ""
    return f"""
    <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
      <div style="background:#1e293b;padding:20px;border-radius:8px">
        <h2 style="color:#60a5fa;margin:0 0 16px">EGX Intelligence Alert</h2>
        <p style="color:#f1f5f9"><strong>Symbol:</strong> {symbol}</p>
        <p style="color:#f1f5f9"><strong>Alert:</strong> {rule_name}</p>
        <p style="color:#f1f5f9"><strong>Type:</strong> {rule_type.replace("_"," ").title()}</p>
        <p style="color:#f1f5f9"><strong>Detail:</strong> {trigger_detail}</p>
        {value_line}
        <hr style="border-color:#334155;margin:16px 0">
        <p style="color:#94a3b8;font-size:12px">{DISCLAIMER}</p>
      </div>
    </div>
    """
