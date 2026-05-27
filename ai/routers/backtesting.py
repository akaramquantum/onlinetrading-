"""
Backtesting router — receives trigger calls from NestJS and queues Celery tasks.
"""
from fastapi import APIRouter, BackgroundTasks

router = APIRouter()


@router.post("/run/{run_id}")
async def trigger_backtest(run_id: str, background_tasks: BackgroundTasks):
    """Trigger backtest Celery task for a given run_id."""
    from workers.tasks.backtesting import run_backtest_task
    background_tasks.add_task(run_backtest_task.delay, run_id)
    return {"status": "queued", "run_id": run_id}
