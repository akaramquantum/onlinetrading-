-- CreateTable
CREATE TABLE "social_sources" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source_type" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "feed_url" TEXT,
    "language" TEXT NOT NULL DEFAULT 'ar',
    "country" TEXT NOT NULL DEFAULT 'EG',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "trust_score" DOUBLE PRECISION NOT NULL DEFAULT 0.4,
    "refresh_interval_minutes" INTEGER NOT NULL DEFAULT 30,
    "terms_note" TEXT,
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "consecutive_failures" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "social_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_posts" (
    "id" TEXT NOT NULL,
    "source_id" TEXT NOT NULL,
    "external_id" TEXT,
    "content_hash" TEXT NOT NULL,
    "raw_text" TEXT NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'ar',
    "author_handle" TEXT,
    "post_url" TEXT,
    "published_at" TIMESTAMP(3) NOT NULL,
    "sentiment" TEXT,
    "sentiment_score" DOUBLE PRECISION,
    "is_spam" BOOLEAN NOT NULL DEFAULT false,
    "is_bot" BOOLEAN NOT NULL DEFAULT false,
    "engagement_score" DOUBLE PRECISION,
    "symbols" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "processed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_posts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "social_hype_scores" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "score_date" DATE NOT NULL,
    "calculated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "post_count" INTEGER NOT NULL DEFAULT 0,
    "positive_count" INTEGER NOT NULL DEFAULT 0,
    "negative_count" INTEGER NOT NULL DEFAULT 0,
    "neutral_count" INTEGER NOT NULL DEFAULT 0,
    "spam_count" INTEGER NOT NULL DEFAULT 0,
    "avg_sentiment" DOUBLE PRECISION,
    "hype_score" DOUBLE PRECISION,
    "volume_spike" BOOLEAN NOT NULL DEFAULT false,
    "volume_spike_ratio" DOUBLE PRECISION,
    "rumor_risk" BOOLEAN NOT NULL DEFAULT false,
    "rumor_risk_score" DOUBLE PRECISION,
    "rumor_risk_reason" TEXT,
    "signal_label" TEXT,
    "confidence_score" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "social_hype_scores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "social_sources_name_key" ON "social_sources"("name");

-- CreateIndex
CREATE UNIQUE INDEX "social_posts_content_hash_key" ON "social_posts"("content_hash");

-- CreateIndex
CREATE INDEX "social_posts_source_id_idx" ON "social_posts"("source_id");

-- CreateIndex
CREATE INDEX "social_posts_published_at_idx" ON "social_posts"("published_at");

-- CreateIndex
CREATE INDEX "social_posts_sentiment_idx" ON "social_posts"("sentiment");

-- CreateIndex
CREATE INDEX "social_hype_scores_symbol_idx" ON "social_hype_scores"("symbol");

-- CreateIndex
CREATE INDEX "social_hype_scores_score_date_idx" ON "social_hype_scores"("score_date");

-- CreateIndex
CREATE UNIQUE INDEX "social_hype_scores_symbol_score_date_key" ON "social_hype_scores"("symbol", "score_date");

-- AddForeignKey
ALTER TABLE "social_posts" ADD CONSTRAINT "social_posts_source_id_fkey" FOREIGN KEY ("source_id") REFERENCES "social_sources"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
