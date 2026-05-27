from celery import Celery
from celery.schedules import crontab
from config import get_settings

settings = get_settings()

celery_app = Celery(
    "egx_workers",
    broker=settings.celery_broker_url,
    backend=settings.celery_result_backend,
    include=[
        "workers.tasks.market",
        "workers.tasks.realtime",
        "workers.tasks.indicators",
        "workers.tasks.news",
        "workers.tasks.ai_agents",
        "workers.tasks.alerts",
        "workers.tasks.ops",
        "workers.tasks.social",
        "workers.tasks.backtesting",
    ],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Africa/Cairo",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_routes={
        "workers.tasks.market.*": {"queue": "queue.market"},
        "workers.tasks.indicators.*": {"queue": "queue.market"},
        "workers.tasks.news.*": {"queue": "queue.news"},
        "workers.tasks.ai_agents.*": {"queue": "queue.ai"},
        "workers.tasks.alerts.*": {"queue": "queue.alerts"},
        "workers.tasks.ops.*": {"queue": "queue.ops"},
        "workers.tasks.social.*": {"queue": "queue.social"},
        "workers.tasks.backtesting.*": {"queue": "queue.ai"},
    },
    beat_schedule={
        "source-health-check": {
            "task": "workers.tasks.ops.source_health_check",
            "schedule": crontab(minute="*/5"),
        },
        "market-prices-during-session": {
            "task": "workers.tasks.market.collect_market_prices",
            "schedule": crontab(minute="*/15", hour="9-16", day_of_week="0-4"),
        },
        # Realtime (delayed ~15 min) intraday snapshots from Mubasher.
        # Fires every 5 min during EGX session — populates price_intraday
        # which powers the "Today" line chart on the stock detail page.
        "realtime-mubasher-every-5min": {
            "task": "workers.tasks.realtime.collect_realtime_prices",
            "schedule": crontab(minute="*/5", hour="10-15", day_of_week="0-4"),
            "options": {"queue": "queue.market"},
        },
        "collect-indices-during-session": {
            "task": "workers.tasks.market.collect_indices",
            "schedule": crontab(minute="*/15", hour="9-16", day_of_week="0-4"),
        },
        "daily-securities-sync": {
            "task": "workers.tasks.market.sync_listed_securities",
            "schedule": crontab(hour="7", minute="0"),
        },
        "calculate-indicators-after-session": {
            "task": "workers.tasks.indicators.calculate_indicators",
            "schedule": crontab(hour="16", minute="0", day_of_week="0-4"),
        },
        "calculate-indicators-intraday": {
            "task": "workers.tasks.indicators.calculate_indicators",
            "schedule": crontab(minute="*/30", hour="10-15", day_of_week="0-4"),
        },
        "collect-egx-news": {
            "task": "workers.tasks.news.collect_egx_news",
            "schedule": crontab(minute="*/30"),
        },
        "collect-egx-disclosures": {
            "task": "workers.tasks.news.collect_egx_disclosures",
            "schedule": crontab(minute="*/10"),
        },
        "daily-market-summary": {
            "task": "workers.tasks.ai_agents.run_daily_market_summary",
            "schedule": crontab(hour="17", minute="30"),
        },
        # Auto-refresh AI analysis for EGX30 every 30 min during EGX session
        # (Sun–Thu, 10:00–15:30 Cairo). The stock-detail "AI freshness"
        # banner expects this — without it, users see stale Stale labels.
        "refresh-ai-intraday": {
            "task": "workers.tasks.ai_agents.refresh_ai_intraday",
            "schedule": crontab(minute="*/30", hour="10-15", day_of_week="0-4"),
            "options": {"queue": "queue.ai"},
        },
        "evaluate-alerts": {
            "task": "workers.tasks.alerts.evaluate_alert_rules",
            "schedule": crontab(minute="*/10"),
        },
        "ai-cost-rollup": {
            "task": "workers.tasks.ops.ai_cost_rollup",
            "schedule": crontab(hour="0", minute="30"),
        },
        "collect-social-posts": {
            "task": "workers.tasks.social.collect_social_posts",
            "schedule": crontab(minute="*/30"),  # every 30 min
            "options": {"queue": "queue.social"},
        },
        "calculate-hype-scores": {
            "task": "workers.tasks.social.calculate_hype_scores",
            "schedule": crontab(minute=0, hour="*/2"),  # every 2 hours
            "options": {"queue": "queue.social"},
        },
    },
)
