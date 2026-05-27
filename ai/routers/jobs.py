from fastapi import APIRouter
from workers.job_registry import JOB_REGISTRY, JobDefinition
from typing import List

router = APIRouter()


@router.get("/jobs/registry", response_model=List[dict])
async def get_job_registry():
    """Return all registered background job types and their definitions."""
    return [
        {
            "job_type": job.job_type,
            "category": job.category,
            "description": job.description,
            "queue": job.queue,
            "default_schedule": job.default_schedule,
            "max_retries": job.max_retries,
            "timeout_seconds": job.timeout_seconds,
        }
        for job in JOB_REGISTRY.values()
    ]
