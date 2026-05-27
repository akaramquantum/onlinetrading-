from pydantic_settings import BaseSettings
from functools import lru_cache


class Settings(BaseSettings):
    app_name: str = "EGX AI Service"
    app_env: str = "development"
    log_level: str = "INFO"

    # All connection strings and credentials must come from environment variables.
    # See .env.example for the full list and .env.production.example for production overrides.
    database_url: str = ""
    redis_url: str = "redis://localhost:6379"
    celery_broker_url: str = "redis://localhost:6379/0"
    celery_result_backend: str = "redis://localhost:6379/1"

    openai_api_key: str = ""
    openai_model: str = "gpt-4o"
    deepseek_api_key: str = ""
    deepseek_api_url: str = "https://api.deepseek.com"
    gemini_api_key: str = ""

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_pass: str = ""
    smtp_from: str = ""

    class Config:
        # Prefer the ai-service local .env, fall back to repo-root .env.
        env_file = (".env", "../.env")
        extra = "ignore"


@lru_cache()
def get_settings() -> Settings:
    return Settings()
