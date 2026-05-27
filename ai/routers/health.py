from fastapi import APIRouter
from datetime import datetime
import redis as redis_client
import psycopg2
from config import get_settings

router = APIRouter()


def check_redis() -> dict:
    settings = get_settings()
    try:
        r = redis_client.from_url(settings.redis_url, socket_connect_timeout=2)
        start = datetime.utcnow()
        r.ping()
        latency_ms = int((datetime.utcnow() - start).total_seconds() * 1000)
        return {"name": "redis", "status": "ok", "latency_ms": latency_ms}
    except Exception as e:
        return {"name": "redis", "status": "error", "message": str(e)}


def check_database() -> dict:
    settings = get_settings()
    try:
        start = datetime.utcnow()
        conn = psycopg2.connect(settings.database_url, connect_timeout=3)
        conn.close()
        latency_ms = int((datetime.utcnow() - start).total_seconds() * 1000)
        return {"name": "database", "status": "ok", "latency_ms": latency_ms}
    except Exception as e:
        return {"name": "database", "status": "error", "message": str(e)}


@router.get("/health")
async def health():
    checks = [check_redis(), check_database()]
    any_error = any(c["status"] != "ok" for c in checks)
    return {
        "status": "degraded" if any_error else "ok",
        "service": "egx-ai-service",
        "version": "0.1.0",
        "timestamp": datetime.utcnow().isoformat(),
        "checks": checks,
    }


@router.get("/health/live")
async def live():
    return {"status": "ok", "service": "egx-ai-service", "timestamp": datetime.utcnow().isoformat()}


@router.get("/health/ready")
async def ready():
    redis_check = check_redis()
    return {
        "status": "ok" if redis_check["status"] == "ok" else "not_ready",
        "service": "egx-ai-service",
        "timestamp": datetime.utcnow().isoformat(),
    }
