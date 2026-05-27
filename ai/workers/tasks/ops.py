from workers.celery_app import celery_app
import structlog
import redis as redis_client
from config import get_settings

logger = structlog.get_logger()


@celery_app.task(
    name="workers.tasks.ops.source_health_check",
    bind=True,
    max_retries=1,
    queue="queue.ops",
)
def source_health_check(self):
    """Minimal source health check — verifies Redis connectivity."""
    settings = get_settings()
    try:
        r = redis_client.from_url(settings.redis_url, socket_connect_timeout=2)
        r.ping()
        logger.info("source_health_check_ok", redis="ok")
        return {"status": "ok", "redis": "ok"}
    except Exception as exc:
        logger.error("source_health_check_failed", error=str(exc))
        return {"status": "error", "error": str(exc)}


@celery_app.task(
    name="workers.tasks.ops.ai_cost_rollup",
    bind=True,
    max_retries=3,
    queue="queue.ops",
)
def ai_cost_rollup(self):
    """Rollup AI costs by tenant. NOT IMPLEMENTED in Milestone 1."""
    logger.info("task_called", task="ai_cost_rollup", status="stub")
    return {"status": "stub", "message": "Not yet implemented — Milestone 8"}
