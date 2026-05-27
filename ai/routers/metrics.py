"""
Prometheus metrics endpoint for the AI service.
Exposes default process metrics + custom counters via prometheus_client.
"""
from fastapi import APIRouter, Response

try:
    from prometheus_client import (
        CONTENT_TYPE_LATEST,
        CollectorRegistry,
        Counter,
        Histogram,
        generate_latest,
        multiprocess,
    )
    from prometheus_client import REGISTRY as DEFAULT_REGISTRY
    _PROM_AVAILABLE = True
except ImportError:  # pragma: no cover
    _PROM_AVAILABLE = False
    DEFAULT_REGISTRY = None
    CONTENT_TYPE_LATEST = "text/plain"

router = APIRouter()


if _PROM_AVAILABLE:
    # Custom application metrics.
    AGENT_RUNS_TOTAL = Counter(
        "agent_runs_total",
        "Total AI agent runs",
        ["agent_name", "status"],
    )
    AGENT_DURATION_SECONDS = Histogram(
        "agent_duration_seconds",
        "AI agent execution duration in seconds",
        ["agent_name"],
        buckets=(0.05, 0.1, 0.25, 0.5, 1, 2, 5, 10, 30),
    )
    BACKGROUND_JOBS_TOTAL = Counter(
        "background_jobs_total",
        "Total background jobs",
        ["job_type", "status"],
    )
    BACKGROUND_JOBS_FAILED_TOTAL = Counter(
        "background_jobs_failed_total",
        "Background job failures",
        ["job_type"],
    )


@router.get("/metrics")
async def metrics() -> Response:
    """Prometheus scrape endpoint."""
    if not _PROM_AVAILABLE:
        return Response(
            content="# prometheus_client not installed\n",
            media_type="text/plain",
            status_code=503,
        )
    data = generate_latest(DEFAULT_REGISTRY)
    return Response(content=data, media_type=CONTENT_TYPE_LATEST)
