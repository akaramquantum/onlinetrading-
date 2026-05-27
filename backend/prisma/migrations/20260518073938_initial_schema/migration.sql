-- CreateTable
CREATE TABLE "tenants" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "primary_domain" TEXT,
    "status" TEXT NOT NULL DEFAULT 'trial',
    "plan_id" TEXT NOT NULL DEFAULT 'free',
    "billing_status" TEXT NOT NULL DEFAULT 'active',
    "settings" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "organizations" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "legal_name" TEXT,
    "country" TEXT,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Cairo',
    "default_language" TEXT NOT NULL DEFAULT 'en',
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "org_id" TEXT,
    "full_name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "last_login_at" TIMESTAMP(3),
    "two_factor_enabled" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "is_system_role" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "permissions" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id","permission_id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role_id")
);

-- CreateTable
CREATE TABLE "refresh_tokens" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "refresh_tokens_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "background_jobs" (
    "id" TEXT NOT NULL,
    "job_type" TEXT NOT NULL,
    "source_id" TEXT,
    "tenant_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "rows_in" INTEGER,
    "rows_out" INTEGER,
    "errors" TEXT,
    "retry_count" INTEGER NOT NULL DEFAULT 0,
    "worker_name" TEXT,
    "trace_id" TEXT,
    "created_timeline_events_count" INTEGER DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "background_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_health" (
    "id" TEXT NOT NULL,
    "source_name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unknown',
    "http_status" INTEGER,
    "last_response_time_ms" INTEGER,
    "last_success" TIMESTAMP(3),
    "last_failure" TIMESTAMP(3),
    "last_error" TEXT,
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "rate_limit_status" TEXT,
    "terms_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "source_health_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "reason" TEXT,
    "before_json" JSONB,
    "after_json" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "watchlists" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbols" TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "watchlists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "alert_rules" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT,
    "rule_type" TEXT NOT NULL,
    "conditions" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "last_triggered_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "alert_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usage_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usage_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "saved_reports" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "report_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "saved_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "access_method" TEXT NOT NULL DEFAULT 'api',
    "base_url" TEXT,
    "api_base_url" TEXT,
    "auth_type" TEXT DEFAULT 'none',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "priority" INTEGER NOT NULL DEFAULT 1,
    "trust_score" DOUBLE PRECISION NOT NULL DEFAULT 0.8,
    "refresh_interval_seconds" INTEGER NOT NULL DEFAULT 900,
    "rate_limit_per_minute" INTEGER,
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "failure_count" INTEGER NOT NULL DEFAULT 0,
    "terms_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sectors" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "name_ar" TEXT NOT NULL,
    "market_id" TEXT NOT NULL,

    CONSTRAINT "sectors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "securities" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "isin" TEXT,
    "company_name_en" TEXT NOT NULL,
    "company_name_ar" TEXT NOT NULL,
    "sector_id" TEXT,
    "market" TEXT NOT NULL DEFAULT 'EGX',
    "board" TEXT,
    "currency" TEXT NOT NULL DEFAULT 'EGP',
    "status" TEXT NOT NULL DEFAULT 'active',
    "listing_date" TIMESTAMP(3),
    "source_id" TEXT,
    "last_price_egp" DOUBLE PRECISION,
    "last_updated_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "securities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "market_sessions" (
    "id" TEXT NOT NULL,
    "session_date" DATE NOT NULL,
    "open_time" TEXT NOT NULL,
    "close_time" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "is_holiday" BOOLEAN NOT NULL DEFAULT false,
    "holiday_name" TEXT,
    "total_volume" BIGINT,
    "total_turnover" DOUBLE PRECISION,
    "advancing_count" INTEGER,
    "declining_count" INTEGER,
    "unchanged_count" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "market_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "price_daily" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "session_date" DATE NOT NULL,
    "open" DOUBLE PRECISION,
    "high" DOUBLE PRECISION,
    "low" DOUBLE PRECISION,
    "close" DOUBLE PRECISION,
    "last" DOUBLE PRECISION,
    "change" DOUBLE PRECISION,
    "change_pct" DOUBLE PRECISION,
    "volume" BIGINT,
    "turnover" DOUBLE PRECISION,
    "trades_count" INTEGER,
    "source_id" TEXT,
    "quality_score" DOUBLE PRECISION DEFAULT 1.0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_daily_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "index_prices" (
    "id" TEXT NOT NULL,
    "index_code" TEXT NOT NULL,
    "index_name" TEXT NOT NULL,
    "last_value" DOUBLE PRECISION NOT NULL,
    "change" DOUBLE PRECISION,
    "change_pct" DOUBLE PRECISION,
    "session_date" DATE NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL,
    "source_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "index_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "source_health_checks" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "checked_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "latency_ms" INTEGER,
    "http_status" INTEGER,
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "source_health_checks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_freshness" (
    "id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'unknown',
    "last_updated_at" TIMESTAMP(3),
    "stale_since_ms" INTEGER,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "data_freshness_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "technical_indicators" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "session_date" DATE NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "ma20" DOUBLE PRECISION,
    "ma50" DOUBLE PRECISION,
    "ma200" DOUBLE PRECISION,
    "ema12" DOUBLE PRECISION,
    "ema26" DOUBLE PRECISION,
    "rsi14" DOUBLE PRECISION,
    "macd_line" DOUBLE PRECISION,
    "macd_signal" DOUBLE PRECISION,
    "macd_histogram" DOUBLE PRECISION,
    "bb_upper" DOUBLE PRECISION,
    "bb_middle" DOUBLE PRECISION,
    "bb_lower" DOUBLE PRECISION,
    "bb_width" DOUBLE PRECISION,
    "atr14" DOUBLE PRECISION,
    "vol_spike" BOOLEAN NOT NULL DEFAULT false,
    "vol_spike_ratio" DOUBLE PRECISION,
    "avg_vol20" BIGINT,
    "support1" DOUBLE PRECISION,
    "resistance1" DOUBLE PRECISION,
    "trend_short" TEXT,
    "trend_medium" TEXT,
    "trend_long" TEXT,
    "technical_score" DOUBLE PRECISION,
    "signal_label" TEXT,
    "data_points_used" INTEGER,
    "warnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "technical_indicators_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tenant_scope" TEXT NOT NULL DEFAULT 'global',
    "source_type" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "feed_url" TEXT,
    "access_method" TEXT NOT NULL DEFAULT 'rss',
    "language" TEXT NOT NULL DEFAULT 'ar',
    "country" TEXT NOT NULL DEFAULT 'EG',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "trust_score" DOUBLE PRECISION NOT NULL DEFAULT 0.7,
    "refresh_interval_minutes" INTEGER NOT NULL DEFAULT 15,
    "requires_javascript" BOOLEAN NOT NULL DEFAULT false,
    "terms_note" TEXT,
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "news_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_articles_raw" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "raw_content" TEXT NOT NULL,
    "raw_url" TEXT,
    "content_hash" TEXT NOT NULL,
    "fetched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "parsed" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_articles_raw_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_articles" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "raw_id" TEXT,
    "title" TEXT NOT NULL,
    "title_ar" TEXT,
    "body" TEXT,
    "summary" TEXT,
    "summary_ar" TEXT,
    "author" TEXT,
    "source_url" TEXT NOT NULL,
    "published_at" TIMESTAMP(3) NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'ar',
    "content_hash" TEXT NOT NULL,
    "sentiment" TEXT,
    "impact_score" DOUBLE PRECISION,
    "urgency_score" DOUBLE PRECISION,
    "confidence_score" DOUBLE PRECISION,
    "event_type" TEXT,
    "is_official" BOOLEAN NOT NULL DEFAULT false,
    "cluster_id" TEXT,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_articles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_article_symbols" (
    "article_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "match_method" TEXT NOT NULL DEFAULT 'text',
    "confidence_score" DOUBLE PRECISION NOT NULL DEFAULT 1.0,

    CONSTRAINT "news_article_symbols_pkey" PRIMARY KEY ("article_id","symbol")
);

-- CreateTable
CREATE TABLE "news_clusters" (
    "id" TEXT NOT NULL,
    "cluster_title" TEXT NOT NULL,
    "primary_article_id" TEXT,
    "symbols" TEXT[],
    "first_seen_at" TIMESTAMP(3) NOT NULL,
    "last_seen_at" TIMESTAMP(3) NOT NULL,
    "article_count" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_clusters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disclosures" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "title_ar" TEXT,
    "published_at" TIMESTAMP(3) NOT NULL,
    "document_url" TEXT,
    "document_type" TEXT NOT NULL DEFAULT 'general',
    "raw_text" TEXT,
    "normalized_text" TEXT,
    "pdf_object_path" TEXT,
    "content_hash" TEXT NOT NULL,
    "event_type" TEXT,
    "is_official" BOOLEAN NOT NULL DEFAULT true,
    "impact_score" DOUBLE PRECISION,
    "summary_ar" TEXT,
    "summary_en" TEXT,
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "disclosures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "disclosure_symbol_links" (
    "disclosure_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,

    CONSTRAINT "disclosure_symbol_links_pkey" PRIMARY KEY ("disclosure_id","symbol")
);

-- CreateTable
CREATE TABLE "stock_timeline_events" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT,
    "symbol" TEXT NOT NULL,
    "event_type" TEXT NOT NULL,
    "event_time" TIMESTAMP(3) NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "source_type" TEXT NOT NULL,
    "source_id" TEXT,
    "analysis_run_id" TEXT,
    "confidence_score" DOUBLE PRECISION,
    "risk_score" DOUBLE PRECISION,
    "payload_json" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_timeline_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "users_tenant_id_email_key" ON "users"("tenant_id", "email");

-- CreateIndex
CREATE UNIQUE INDEX "roles_tenant_id_name_key" ON "roles"("tenant_id", "name");

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE UNIQUE INDEX "refresh_tokens_token_key" ON "refresh_tokens"("token");

-- CreateIndex
CREATE INDEX "background_jobs_status_idx" ON "background_jobs"("status");

-- CreateIndex
CREATE INDEX "background_jobs_job_type_idx" ON "background_jobs"("job_type");

-- CreateIndex
CREATE INDEX "background_jobs_created_at_idx" ON "background_jobs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "source_health_source_name_key" ON "source_health"("source_name");

-- CreateIndex
CREATE INDEX "audit_logs_tenant_id_idx" ON "audit_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- CreateIndex
CREATE INDEX "usage_events_tenant_id_idx" ON "usage_events"("tenant_id");

-- CreateIndex
CREATE INDEX "usage_events_event_type_idx" ON "usage_events"("event_type");

-- CreateIndex
CREATE INDEX "saved_reports_tenant_id_idx" ON "saved_reports"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "data_sources_name_key" ON "data_sources"("name");

-- CreateIndex
CREATE UNIQUE INDEX "sectors_code_key" ON "sectors"("code");

-- CreateIndex
CREATE UNIQUE INDEX "securities_symbol_key" ON "securities"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "securities_isin_key" ON "securities"("isin");

-- CreateIndex
CREATE UNIQUE INDEX "market_sessions_session_date_key" ON "market_sessions"("session_date");

-- CreateIndex
CREATE INDEX "price_daily_symbol_idx" ON "price_daily"("symbol");

-- CreateIndex
CREATE INDEX "price_daily_session_date_idx" ON "price_daily"("session_date");

-- CreateIndex
CREATE UNIQUE INDEX "price_daily_symbol_session_date_key" ON "price_daily"("symbol", "session_date");

-- CreateIndex
CREATE INDEX "index_prices_index_code_idx" ON "index_prices"("index_code");

-- CreateIndex
CREATE UNIQUE INDEX "index_prices_index_code_session_date_key" ON "index_prices"("index_code", "session_date");

-- CreateIndex
CREATE INDEX "source_health_checks_source_id_idx" ON "source_health_checks"("source_id");

-- CreateIndex
CREATE INDEX "source_health_checks_checked_at_idx" ON "source_health_checks"("checked_at");

-- CreateIndex
CREATE UNIQUE INDEX "data_freshness_category_key" ON "data_freshness"("category");

-- CreateIndex
CREATE INDEX "technical_indicators_symbol_idx" ON "technical_indicators"("symbol");

-- CreateIndex
CREATE INDEX "technical_indicators_session_date_idx" ON "technical_indicators"("session_date");

-- CreateIndex
CREATE UNIQUE INDEX "technical_indicators_symbol_session_date_key" ON "technical_indicators"("symbol", "session_date");

-- CreateIndex
CREATE UNIQUE INDEX "news_sources_name_key" ON "news_sources"("name");

-- CreateIndex
CREATE INDEX "news_articles_raw_source_id_idx" ON "news_articles_raw"("source_id");

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_raw_content_hash_key" ON "news_articles_raw"("content_hash");

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_raw_id_key" ON "news_articles"("raw_id");

-- CreateIndex
CREATE UNIQUE INDEX "news_articles_content_hash_key" ON "news_articles"("content_hash");

-- CreateIndex
CREATE INDEX "news_articles_published_at_idx" ON "news_articles"("published_at");

-- CreateIndex
CREATE INDEX "news_articles_source_id_idx" ON "news_articles"("source_id");

-- CreateIndex
CREATE INDEX "news_articles_sentiment_idx" ON "news_articles"("sentiment");

-- CreateIndex
CREATE INDEX "news_article_symbols_symbol_idx" ON "news_article_symbols"("symbol");

-- CreateIndex
CREATE UNIQUE INDEX "disclosures_content_hash_key" ON "disclosures"("content_hash");

-- CreateIndex
CREATE INDEX "disclosures_symbol_idx" ON "disclosures"("symbol");

-- CreateIndex
CREATE INDEX "disclosures_published_at_idx" ON "disclosures"("published_at");

-- CreateIndex
CREATE INDEX "disclosure_symbol_links_symbol_idx" ON "disclosure_symbol_links"("symbol");

-- CreateIndex
CREATE INDEX "stock_timeline_events_symbol_idx" ON "stock_timeline_events"("symbol");

-- CreateIndex
CREATE INDEX "stock_timeline_events_event_time_idx" ON "stock_timeline_events"("event_time");

-- CreateIndex
CREATE INDEX "stock_timeline_events_event_type_idx" ON "stock_timeline_events"("event_type");

-- AddForeignKey
ALTER TABLE "organizations" ADD CONSTRAINT "organizations_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_org_id_fkey" FOREIGN KEY ("org_id") REFERENCES "organizations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "background_jobs" ADD CONSTRAINT "background_jobs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "watchlists" ADD CONSTRAINT "watchlists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_rules" ADD CONSTRAINT "alert_rules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "usage_events" ADD CONSTRAINT "usage_events_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "saved_reports" ADD CONSTRAINT "saved_reports_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "securities" ADD CONSTRAINT "securities_sector_id_fkey" FOREIGN KEY ("sector_id") REFERENCES "sectors"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "securities" ADD CONSTRAINT "securities_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_daily" ADD CONSTRAINT "price_daily_symbol_fkey" FOREIGN KEY ("symbol") REFERENCES "securities"("symbol") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_daily" ADD CONSTRAINT "price_daily_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "index_prices" ADD CONSTRAINT "index_prices_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "source_health_checks" ADD CONSTRAINT "source_health_checks_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "data_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles_raw" ADD CONSTRAINT "news_articles_raw_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "news_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "news_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_raw_id_fkey" FOREIGN KEY ("raw_id") REFERENCES "news_articles_raw"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_articles" ADD CONSTRAINT "news_articles_cluster_id_fkey" FOREIGN KEY ("cluster_id") REFERENCES "news_clusters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "news_article_symbols" ADD CONSTRAINT "news_article_symbols_article_id_fkey" FOREIGN KEY ("article_id") REFERENCES "news_articles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "disclosure_symbol_links" ADD CONSTRAINT "disclosure_symbol_links_disclosure_id_fkey" FOREIGN KEY ("disclosure_id") REFERENCES "disclosures"("id") ON DELETE CASCADE ON UPDATE CASCADE;
