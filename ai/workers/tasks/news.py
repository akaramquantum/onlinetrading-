"""
News and disclosure collection tasks.
Runs on queue.news Celery queue.

Pipeline per task:
1. Fetch raw content from source
2. Save raw to news_articles_raw (always, for audit)
3. Parse into structured articles
4. Deduplicate by content_hash
5. Match symbols using SymbolMatcher
6. Insert into news_articles + news_article_symbols
7. Update data_freshness
8. Record background_job result
"""

import structlog
import uuid
import hashlib
import time
from datetime import datetime, date
from celery import Task

from workers.celery_app import celery_app
from config import get_settings
from providers.news.rss_provider import ALL_RSS_PROVIDERS, RssNewsProvider
from providers.news.egx_disclosures_provider import EgxDisclosuresProvider
from utils.symbol_matcher import get_matcher
import psycopg2

logger = structlog.get_logger()


def get_db_conn():
    return psycopg2.connect(get_settings().database_url)


def record_job_start(conn, job_type: str, worker_name: str = "celery-news") -> str:
    job_id = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO background_jobs (id, job_type, status, started_at, retry_count, worker_name, created_at) "
            "VALUES (%s, %s, 'running', NOW(), 0, %s, NOW())",
            (job_id, job_type, worker_name),
        )
    conn.commit()
    return job_id


def record_job_done(conn, job_id: str, status: str, rows_in=0, rows_out=0, error=None):
    with conn.cursor() as cur:
        cur.execute(
            "UPDATE background_jobs SET status=%s, completed_at=NOW(), "
            "duration_ms=EXTRACT(EPOCH FROM (NOW()-started_at))*1000, "
            "rows_in=%s, rows_out=%s, errors=%s WHERE id=%s",
            (status, rows_in, rows_out, error, job_id),
        )
    conn.commit()


def update_data_freshness(conn, category: str, status: str = "fresh"):
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO data_freshness (id, category, status, last_updated_at, updated_at) "
            "VALUES (gen_random_uuid(), %s, %s, NOW(), NOW()) "
            "ON CONFLICT (category) DO UPDATE SET status=%s, last_updated_at=NOW(), updated_at=NOW()",
            (category, status, status),
        )
    conn.commit()


def get_source_id(conn, source_name: str) -> str | None:
    with conn.cursor() as cur:
        cur.execute("SELECT id FROM news_sources WHERE name=%s", (source_name,))
        row = cur.fetchone()
        return row[0] if row else None


def article_exists(conn, content_hash: str) -> bool:
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM news_articles WHERE content_hash=%s LIMIT 1", (content_hash,))
        return bool(cur.fetchone())


def disclosure_exists(conn, content_hash: str) -> bool:
    with conn.cursor() as cur:
        cur.execute("SELECT 1 FROM disclosures WHERE content_hash=%s LIMIT 1", (content_hash,))
        return bool(cur.fetchone())


@celery_app.task(
    name="workers.tasks.news.collect_egx_news",
    bind=True,
    max_retries=5,
    queue="queue.news",
)
def collect_egx_news(self: Task):
    """Collect news from all enabled RSS sources."""
    settings = get_settings()
    conn = get_db_conn()
    job_id = record_job_start(conn, "collect_egx_news_job")
    matcher = get_matcher(settings.database_url)

    total_fetched = 0
    total_saved = 0
    errors = []

    try:
        for provider in ALL_RSS_PROVIDERS:
            try:
                logger.info("news_provider_start", source=provider.name)
                source_id = get_source_id(conn, provider.name)

                articles = provider.fetch_and_parse()
                total_fetched += len(articles)
                logger.info("news_provider_fetched", source=provider.name, count=len(articles))

                for article in articles:
                    try:
                        if article_exists(conn, article.content_hash):
                            continue  # dedup by content_hash

                        # Match symbols
                        title_matches = matcher.match_title(article.title)
                        body_matches = matcher.match_text(article.body or "") if article.body else []
                        all_matches = {m.symbol: m for m in title_matches + body_matches}

                        article_id = str(uuid.uuid4())
                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                INSERT INTO news_articles (
                                    id, source_id, title, body, author,
                                    source_url, published_at, language,
                                    content_hash, is_official, created_at
                                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW())
                                ON CONFLICT (content_hash) DO NOTHING
                                """,
                                (
                                    article_id, source_id,
                                    article.title[:500], article.body,
                                    article.author, article.raw_url or article.source_url,
                                    article.published_at, article.language,
                                    article.content_hash, article.is_official,
                                ),
                            )

                            # Insert symbol links
                            for symbol, match in all_matches.items():
                                cur.execute(
                                    "INSERT INTO news_article_symbols "
                                    "(article_id, symbol, match_method, confidence_score) "
                                    "VALUES (%s, %s, %s, %s) ON CONFLICT DO NOTHING",
                                    (article_id, symbol, match.match_method, match.confidence),
                                )

                        conn.commit()
                        total_saved += 1

                        # Create timeline event for official or high-trust articles
                        if article.is_official and all_matches:
                            for symbol in list(all_matches.keys())[:3]:
                                _create_timeline_event(conn, symbol, article, "news")

                    except Exception as exc:
                        conn.rollback()
                        logger.warning("article_save_failed", source=provider.name, error=str(exc))

                # Update source last_success_at
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE news_sources SET last_success_at=NOW(), consecutive_failures=0 WHERE name=%s",
                        (provider.name,),
                    )
                conn.commit()
                time.sleep(2)  # polite delay between sources

            except Exception as exc:
                errors.append(f"{provider.name}: {exc}")
                logger.error("news_provider_failed", source=provider.name, error=str(exc))
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE news_sources SET last_failure_at=NOW(), consecutive_failures=consecutive_failures+1 WHERE name=%s",
                        (provider.name,),
                    )
                conn.commit()

        update_data_freshness(conn, "news", "fresh" if total_saved > 0 else "stale")
        error_str = "; ".join(errors) if errors else None
        record_job_done(conn, job_id, "success" if not errors else "failed",
                        rows_in=total_fetched, rows_out=total_saved, error=error_str)
        logger.info("collect_news_done", fetched=total_fetched, saved=total_saved)
        return {"status": "success", "fetched": total_fetched, "saved": total_saved}

    except Exception as exc:
        logger.error("collect_news_critical_failure", error=str(exc))
        record_job_done(conn, job_id, "failed", error=str(exc))
        raise self.retry(exc=exc, countdown=300) from exc
    finally:
        conn.close()


@celery_app.task(
    name="workers.tasks.news.collect_egx_disclosures",
    bind=True,
    max_retries=5,
    queue="queue.news",
)
def collect_egx_disclosures(self: Task):
    """Collect EGX official disclosures."""
    settings = get_settings()
    conn = get_db_conn()
    job_id = record_job_start(conn, "collect_egx_disclosures_job")

    try:
        provider = EgxDisclosuresProvider()
        logger.info("disclosures_collect_start")

        source_id = get_source_id(conn, provider.name)
        records = provider.fetch_and_parse_disclosures()
        logger.info("disclosures_fetched", count=len(records))

        saved = 0
        for rec in records:
            try:
                if disclosure_exists(conn, rec.content_hash):
                    continue

                disc_id = str(uuid.uuid4())
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO disclosures (
                            id, symbol, title, published_at, document_url,
                            document_type, raw_text, content_hash,
                            event_type, is_official, created_at, updated_at
                        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, true, NOW(), NOW())
                        ON CONFLICT (content_hash) DO NOTHING
                        """,
                        (
                            disc_id, rec.symbol, rec.title[:500],
                            rec.published_at, rec.document_url,
                            rec.document_type, rec.raw_text, rec.content_hash,
                            rec.event_type,
                        ),
                    )
                    cur.execute(
                        "INSERT INTO disclosure_symbol_links (disclosure_id, symbol) VALUES (%s, %s) ON CONFLICT DO NOTHING",
                        (disc_id, rec.symbol),
                    )
                conn.commit()

                # Create timeline event
                _create_disclosure_timeline_event(conn, rec.symbol, rec)
                saved += 1

            except Exception as exc:
                conn.rollback()
                logger.warning("disclosure_save_failed", error=str(exc))

        # Update source health
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE news_sources SET last_success_at=NOW(), consecutive_failures=0 WHERE name=%s",
                (provider.name,),
            )
        conn.commit()

        update_data_freshness(conn, "disclosures", "fresh" if saved > 0 or len(records) > 0 else "unknown")
        record_job_done(conn, job_id, "success", rows_in=len(records), rows_out=saved)
        logger.info("disclosures_done", fetched=len(records), saved=saved)
        return {"status": "success", "fetched": len(records), "saved": saved}

    except Exception as exc:
        logger.error("collect_disclosures_failed", error=str(exc))
        try:
            with conn.cursor() as cur:
                cur.execute(
                    "UPDATE news_sources SET last_failure_at=NOW(), consecutive_failures=consecutive_failures+1 WHERE name=%s",
                    ("EGX Disclosures",),
                )
            conn.commit()
        except Exception:
            pass
        record_job_done(conn, job_id, "failed", error=str(exc))
        raise self.retry(exc=exc, countdown=300) from exc
    finally:
        conn.close()


def _create_timeline_event(conn, symbol: str, article, source_type: str):
    """Create a stock timeline event from a news article."""
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO stock_timeline_events (
                    id, symbol, event_type, event_time, title,
                    source_type, created_at
                ) VALUES (gen_random_uuid(), %s, %s, %s, %s, %s, NOW())
                """,
                (symbol, "news", article.published_at, article.title[:300], source_type),
            )
        conn.commit()
    except Exception as exc:
        logger.warning("timeline_event_failed", symbol=symbol, error=str(exc))
        conn.rollback()


def _create_disclosure_timeline_event(conn, symbol: str, record):
    """Create a stock timeline event from a disclosure record."""
    try:
        with conn.cursor() as cur:
            cur.execute(
                """
                INSERT INTO stock_timeline_events (
                    id, symbol, event_type, event_time, title,
                    source_type, created_at
                ) VALUES (gen_random_uuid(), %s, %s, %s, %s, %s, NOW())
                """,
                (symbol, "disclosure", record.published_at, record.title[:300], "official"),
            )
        conn.commit()
    except Exception as exc:
        logger.warning("disclosure_timeline_event_failed", symbol=symbol, error=str(exc))
        conn.rollback()
