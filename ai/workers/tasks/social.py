"""
Social intelligence Celery tasks.
Collects public social posts, runs sentiment analysis, computes hype + rumor risk scores.

This is decision-support analysis only, not financial advice. All investments involve risk.
"""
import logging
import uuid
from collections import defaultdict
from datetime import date, datetime, timedelta

import psycopg2
import structlog

from config import get_settings
from workers.celery_app import celery_app

logger = structlog.get_logger()


def get_db_conn():
    return psycopg2.connect(get_settings().database_url)


def record_job_start(conn, job_type: str, worker_name: str = "celery-social") -> str:
    job_id = str(uuid.uuid4())
    with conn.cursor() as cur:
        cur.execute(
            "INSERT INTO background_jobs (id, job_type, status, started_at, retry_count, worker_name, created_at) "
            "VALUES (%s, %s, 'running', NOW(), 0, %s, NOW())",
            (job_id, job_type, worker_name),
        )
    conn.commit()
    return job_id


def record_job_done(conn, job_id: str, status: str, rows_in: int = 0, rows_out: int = 0, error=None):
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


def _seed_social_sources_if_empty(conn):
    """Auto-seed social_sources table if it is empty."""
    from providers.social.public_social_provider import SOCIAL_SOURCES

    with conn.cursor() as cur:
        cur.execute("SELECT COUNT(*) FROM social_sources")
        count = cur.fetchone()[0]

    if count == 0:
        logger.info("social_sources_empty_seeding")
        with conn.cursor() as cur:
            for p in SOCIAL_SOURCES:
                cur.execute(
                    """
                    INSERT INTO social_sources
                        (name, source_type, url, feed_url, language,
                         trust_score, refresh_interval_minutes, terms_note,
                         created_at, updated_at)
                    VALUES (%s, 'public_rss', %s, %s, %s, %s, 30,
                        'Public RSS feed - publicly accessible content only',
                        NOW(), NOW())
                    ON CONFLICT (name) DO NOTHING
                    """,
                    (p.source_name, p.rss_url, p.rss_url, p.language, p.trust_score),
                )
        conn.commit()
        logger.info("social_sources_seeded", count=len(SOCIAL_SOURCES))


@celery_app.task(
    name="workers.tasks.social.collect_social_posts",
    bind=True,
    max_retries=3,
    queue="queue.social",
)
def collect_social_posts(self):
    """
    Fetch posts from all enabled public social sources,
    run sentiment + spam analysis, store in social_posts table.
    """
    from analytics.sentiment import analyze_sentiment, is_likely_spam, is_rumor
    from providers.social.public_social_provider import SOCIAL_SOURCES
    from utils.symbol_matcher import SymbolMatcher

    settings = get_settings()
    conn = get_db_conn()
    job_id = record_job_start(conn, "collect_social_posts")
    total_fetched = 0
    total_saved = 0
    errors = []

    try:
        # Auto-seed social sources if table is empty
        _seed_social_sources_if_empty(conn)

        # Build symbol matcher
        matcher = SymbolMatcher(settings.database_url)
        matcher.load_from_db()

        for provider in SOCIAL_SOURCES:
            try:
                # Get source_id from DB
                with conn.cursor() as cur:
                    cur.execute("SELECT id FROM social_sources WHERE name = %s", (provider.source_name,))
                    row = cur.fetchone()

                if not row:
                    logger.debug("social_source_not_in_db", source=provider.source_name)
                    continue
                source_id = row[0]

                posts = provider.fetch(max_items=50)
                total_fetched += len(posts)
                logger.info("social_provider_fetched", source=provider.source_name, count=len(posts))

                for post in posts:
                    try:
                        # Dedup check
                        with conn.cursor() as cur:
                            cur.execute(
                                "SELECT id FROM social_posts WHERE content_hash = %s",
                                (post.content_hash,),
                            )
                            if cur.fetchone():
                                continue

                        spam = is_likely_spam(post.raw_text)
                        rumor_kw = is_rumor(post.raw_text, post.language)
                        sentiment_label, sentiment_score = analyze_sentiment(post.raw_text, post.language)

                        # Symbol matching — use match_text() as per SymbolMatcher API
                        match_results = matcher.match_text(post.raw_text)
                        symbols = [m.symbol for m in match_results[:5]]  # cap at 5 per post

                        with conn.cursor() as cur:
                            cur.execute(
                                """
                                INSERT INTO social_posts
                                    (source_id, content_hash, raw_text, language,
                                     author_handle, post_url, published_at,
                                     sentiment, sentiment_score,
                                     is_spam, is_bot, symbols,
                                     processed_at, created_at)
                                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW(), NOW())
                                ON CONFLICT (content_hash) DO NOTHING
                                """,
                                (
                                    source_id, post.content_hash, post.raw_text,
                                    post.language, post.author_handle, post.post_url,
                                    post.published_at, sentiment_label, sentiment_score,
                                    spam, False, symbols,
                                ),
                            )
                        conn.commit()
                        total_saved += 1

                    except Exception as exc:
                        conn.rollback()
                        logger.warning("social_post_save_failed", source=provider.source_name, error=str(exc))

                # Update source health
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE social_sources SET last_success_at=NOW(), consecutive_failures=0 WHERE id=%s",
                        (source_id,),
                    )
                conn.commit()

            except Exception as exc:
                errors.append(f"{provider.source_name}: {exc}")
                logger.error("social_provider_failed", source=provider.source_name, error=str(exc))
                with conn.cursor() as cur:
                    cur.execute(
                        "UPDATE social_sources SET last_failure_at=NOW(), "
                        "consecutive_failures=consecutive_failures+1 WHERE name=%s",
                        (provider.source_name,),
                    )
                conn.commit()

        update_data_freshness(conn, "social_posts", "fresh" if total_saved > 0 else "stale")
        error_str = "; ".join(errors) if errors else None
        record_job_done(conn, job_id, "success" if not errors else "partial",
                        rows_in=total_fetched, rows_out=total_saved, error=error_str)
        logger.info("collect_social_posts_done", fetched=total_fetched, saved=total_saved)
        return {"status": "success", "fetched": total_fetched, "saved": total_saved}

    except Exception as exc:
        logger.error("collect_social_posts_critical_failure", error=str(exc))
        try:
            record_job_done(conn, job_id, "failed", error=str(exc))
        except Exception:
            pass
        raise self.retry(exc=exc, countdown=300) from exc
    finally:
        conn.close()


@celery_app.task(
    name="workers.tasks.social.calculate_hype_scores",
    bind=True,
    max_retries=3,
    queue="queue.social",
)
def calculate_hype_scores(self):
    """
    Aggregate social posts from last 24h per symbol, compute hype + rumor risk scores.
    Runs after collect_social_posts completes.

    Signal labels used (decision-support only, not financial advice):
    - Hype Detected
    - Rumor Risk
    - Needs Official Confirmation
    - Normal
    """
    from analytics.sentiment import compute_hype_score, compute_rumor_risk_score, is_rumor

    conn = get_db_conn()
    job_id = record_job_start(conn, "calculate_hype_scores")
    today = date.today()
    since = datetime.utcnow() - timedelta(hours=24)
    week_ago = datetime.utcnow() - timedelta(days=7)

    try:
        # Fetch all non-spam posts from last 24h with at least one symbol
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT unnest(symbols) AS sym,
                       sentiment,
                       sentiment_score,
                       raw_text,
                       language
                FROM social_posts
                WHERE published_at >= %s
                  AND is_spam = false
                  AND array_length(symbols, 1) > 0
                """,
                (since,),
            )
            rows = cur.fetchall()

        total_rows = len(rows)
        logger.info("hype_score_rows_fetched", count=total_rows)

        # Group by symbol
        by_symbol: dict = defaultdict(list)
        for sym, sentiment, score, text, lang in rows:
            by_symbol[sym].append({
                "sentiment": sentiment,
                "score": float(score) if score is not None else 0.0,
                "text": text,
                "lang": lang or "ar",
            })

        # Baseline post count over the prior 7 days for volume spike detection
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT unnest(symbols) AS sym, COUNT(*) AS cnt
                FROM social_posts
                WHERE published_at >= %s AND published_at < %s
                  AND is_spam = false
                  AND array_length(symbols, 1) > 0
                GROUP BY sym
                """,
                (week_ago, since),
            )
            baseline_rows = cur.fetchall()
        baseline: dict = {r[0]: int(r[1]) for r in baseline_rows}

        saved = 0
        for symbol, posts in by_symbol.items():
            n = len(posts)
            pos = sum(1 for p in posts if p["sentiment"] == "positive")
            neg = sum(1 for p in posts if p["sentiment"] == "negative")
            neutral = n - pos - neg
            scores = [p["score"] for p in posts]
            avg_sentiment = sum(scores) / len(scores) if scores else 0.0
            pos_ratio = pos / n if n else 0.0
            neg_ratio = neg / n if n else 0.0

            # Volume spike: compare daily count to 7-day rolling daily average
            weekly_total = baseline.get(symbol, 0)
            weekly_avg_per_day = weekly_total / 7.0 if weekly_total > 0 else 1.0
            vol_ratio = n / weekly_avg_per_day
            vol_spike = vol_ratio >= 2.0

            hype = compute_hype_score(n, pos_ratio, neg_ratio, avg_sentiment, vol_ratio)

            # Check for recent official disclosure (last 48h)
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT COUNT(*) FROM disclosures WHERE symbol = %s AND published_at >= %s",
                    (symbol, datetime.utcnow() - timedelta(hours=48)),
                )
                disc_count = cur.fetchone()[0]
            has_disclosure = disc_count > 0

            # Rumor keyword ratio
            rumor_posts = sum(1 for p in posts if is_rumor(p["text"], p["lang"]))
            rumor_ratio = rumor_posts / n if n else 0.0

            rumor_score, is_risk, reason = compute_rumor_risk_score(hype, has_disclosure, rumor_ratio)

            # Signal labels — safe decision-support wording only
            if is_risk:
                signal_label = "Rumor Risk"
            elif hype > 70:
                signal_label = "Hype Detected"
            elif hype > 45:
                signal_label = "Needs Official Confirmation"
            else:
                signal_label = "Normal"

            # Confidence scales with post volume, capped at 0.7
            confidence = round(min(0.3 + (n / 50.0) * 0.4, 0.7), 4)

            try:
                with conn.cursor() as cur:
                    cur.execute(
                        """
                        INSERT INTO social_hype_scores
                            (symbol, score_date, post_count, positive_count,
                             negative_count, neutral_count, spam_count,
                             avg_sentiment, hype_score, volume_spike,
                             volume_spike_ratio, rumor_risk, rumor_risk_score,
                             rumor_risk_reason, signal_label, confidence_score,
                             created_at)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s,
                                %s, %s, %s, %s, %s, %s, NOW())
                        ON CONFLICT (symbol, score_date) DO UPDATE SET
                            post_count          = EXCLUDED.post_count,
                            positive_count      = EXCLUDED.positive_count,
                            negative_count      = EXCLUDED.negative_count,
                            neutral_count       = EXCLUDED.neutral_count,
                            avg_sentiment       = EXCLUDED.avg_sentiment,
                            hype_score          = EXCLUDED.hype_score,
                            volume_spike        = EXCLUDED.volume_spike,
                            volume_spike_ratio  = EXCLUDED.volume_spike_ratio,
                            rumor_risk          = EXCLUDED.rumor_risk,
                            rumor_risk_score    = EXCLUDED.rumor_risk_score,
                            rumor_risk_reason   = EXCLUDED.rumor_risk_reason,
                            signal_label        = EXCLUDED.signal_label,
                            confidence_score    = EXCLUDED.confidence_score
                        """,
                        (
                            symbol, today, n, pos, neg, neutral, 0,
                            avg_sentiment, hype, vol_spike, round(vol_ratio, 2),
                            is_risk, rumor_score, reason, signal_label, confidence,
                        ),
                    )
                conn.commit()
                saved += 1
            except Exception as exc:
                conn.rollback()
                logger.warning("hype_score_save_failed", symbol=symbol, error=str(exc))

        update_data_freshness(conn, "social_intelligence", "fresh" if saved > 0 else "stale")
        record_job_done(conn, job_id, "success", rows_in=total_rows, rows_out=saved)
        logger.info("calculate_hype_scores_done", symbols=saved)
        return {"status": "success", "symbols_scored": saved}

    except Exception as exc:
        logger.error("calculate_hype_scores_critical_failure", error=str(exc))
        try:
            record_job_done(conn, job_id, "failed", error=str(exc))
        except Exception:
            pass
        raise self.retry(exc=exc, countdown=300) from exc
    finally:
        conn.close()
