from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import structlog

from config import get_settings
from routers import health, jobs
from routers.analysis import router as analysis_router
from routers.ops import router as ops_router
from routers.backtesting import router as backtest_router
from routers.metrics import router as metrics_router

logger = structlog.get_logger()


@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("egx_ai_service_starting", version="0.1.0")
    yield
    logger.info("egx_ai_service_stopped")


def create_app() -> FastAPI:
    settings = get_settings()

    app = FastAPI(
        title="EGX AI Decision Intelligence Service",
        description="AI/Data engine for EGX Portal — multi-agent orchestrator, data collectors, and background workers",
        version="0.1.0",
        docs_url="/docs" if settings.app_env != "production" else None,
        redoc_url="/redoc" if settings.app_env != "production" else None,
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:3000", "http://localhost:3001"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(health.router, tags=["Health"])
    app.include_router(jobs.router, prefix="/api/v1", tags=["Jobs"])
    app.include_router(analysis_router)
    app.include_router(ops_router, prefix="/api/v1/ops", tags=["ops"])
    app.include_router(backtest_router, prefix="/api/v1/backtesting", tags=["backtesting"])
    app.include_router(metrics_router, tags=["metrics"])

    return app


app = create_app()
