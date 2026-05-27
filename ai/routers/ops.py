"""
Operations Center API — provides queue stats, worker health, Celery task inspection.
Used by the admin dashboard for real-time monitoring.
"""
from fastapi import APIRouter
from typing import Any, Dict, List

router = APIRouter()


@router.get("/queue/stats")
async def get_queue_stats() -> Dict[str, Any]:
    """
    Returns Redis queue depths for all Celery queues.
    Falls back gracefully if Redis is not available.
    """
    try:
        import redis
        from config import get_settings
        settings = get_settings()

        r = redis.from_url(settings.redis_url, socket_connect_timeout=2)

        queue_names = [
            "queue.market",
            "queue.news",
            "queue.ai",
            "queue.social",
            "queue.alerts",
            "queue.ops",
            "celery",  # default queue
        ]

        queues = []
        for qname in queue_names:
            try:
                depth = r.llen(qname)
                queues.append({
                    "name": qname,
                    "depth": depth,
                    "status": "ok",
                })
            except Exception:
                queues.append({"name": qname, "depth": 0, "status": "unknown"})

        return {
            "status": "ok",
            "queues": queues,
            "total_queued": sum(q["depth"] for q in queues),
        }
    except Exception as exc:
        return {
            "status": "unavailable",
            "error": str(exc),
            "queues": [],
            "total_queued": 0,
        }


@router.get("/workers/stats")
async def get_worker_stats() -> Dict[str, Any]:
    """
    Returns Celery worker inspect stats (active tasks, reserved tasks).
    Times out after 3 seconds to avoid blocking.
    """
    try:
        from workers.celery_app import celery_app

        inspect = celery_app.control.inspect(timeout=3.0)

        active_raw = inspect.active() or {}
        reserved_raw = inspect.reserved() or {}
        stats_raw = inspect.stats() or {}

        workers = []
        all_worker_names = set(active_raw) | set(reserved_raw) | set(stats_raw)

        for worker_name in all_worker_names:
            active_tasks = active_raw.get(worker_name, [])
            reserved_tasks = reserved_raw.get(worker_name, [])
            worker_stats = stats_raw.get(worker_name, {})

            workers.append({
                "name": worker_name,
                "status": "online",
                "active_count": len(active_tasks),
                "reserved_count": len(reserved_tasks),
                "active_tasks": [
                    {
                        "id": t.get("id"),
                        "name": t.get("name"),
                        "args": str(t.get("args", ""))[:100],
                        "time_start": t.get("time_start"),
                    }
                    for t in active_tasks[:5]  # cap at 5
                ],
                "total_tasks": worker_stats.get("total", {}),
                "pool": worker_stats.get("pool", {}).get("implementation", "unknown"),
            })

        return {
            "status": "ok" if workers else "no_workers",
            "worker_count": len(workers),
            "workers": workers,
        }
    except Exception as exc:
        return {
            "status": "unavailable",
            "error": str(exc),
            "worker_count": 0,
            "workers": [],
        }


@router.get("/celery/beat/schedules")
async def get_beat_schedules() -> List[Dict[str, Any]]:
    """Returns all configured Celery beat schedules."""
    try:
        from workers.celery_app import celery_app
        beat_schedule = celery_app.conf.beat_schedule or {}
        schedules = []
        for name, config in beat_schedule.items():
            schedule = config.get("schedule")
            schedule_str = str(schedule) if schedule else "unknown"
            schedules.append({
                "name": name,
                "task": config.get("task"),
                "schedule": schedule_str,
                "queue": config.get("options", {}).get("queue", "default"),
            })
        return schedules
    except Exception as exc:
        return [{"error": str(exc)}]


@router.get("/celery/registered")
async def get_registered_tasks() -> Dict[str, Any]:
    """Returns all registered Celery task names."""
    try:
        from workers.celery_app import celery_app
        inspect = celery_app.control.inspect(timeout=3.0)
        registered = inspect.registered() or {}
        all_tasks: set = set()
        for worker_tasks in registered.values():
            all_tasks.update(worker_tasks)
        return {
            "status": "ok",
            "count": len(all_tasks),
            "tasks": sorted(all_tasks),
        }
    except Exception as exc:
        return {"status": "unavailable", "error": str(exc), "count": 0, "tasks": []}


@router.get("/system/info")
async def get_system_info() -> Dict[str, Any]:
    """Returns basic system resource usage for the AI service process."""
    try:
        import psutil
        import platform

        proc = psutil.Process()
        mem = proc.memory_info()
        cpu = psutil.cpu_percent(interval=0.1)

        return {
            "status": "ok",
            "platform": platform.system(),
            "python_version": platform.python_version(),
            "cpu_percent": cpu,
            "memory_rss_mb": round(mem.rss / 1024 / 1024, 1),
            "memory_vms_mb": round(mem.vms / 1024 / 1024, 1),
            "open_files": len(proc.open_files()),
        }
    except ImportError:
        return {"status": "psutil_not_installed", "cpu_percent": 0, "memory_rss_mb": 0}
    except Exception as exc:
        return {"status": "error", "error": str(exc)}
