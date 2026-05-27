-- CreateTable
CREATE TABLE "ai_analysis_runs" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "triggered_by" TEXT NOT NULL DEFAULT 'scheduled',
    "triggered_by_user_id" TEXT,
    "tenant_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "final_label" TEXT,
    "final_score" DOUBLE PRECISION,
    "confidence_score" DOUBLE PRECISION,
    "risk_score" DOUBLE PRECISION,
    "summary_en" TEXT,
    "summary_ar" TEXT,
    "reasons" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "warnings" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "monitor_conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "disclaimer" TEXT NOT NULL DEFAULT 'This is decision-support analysis only, not financial advice. All investments involve risk.',
    "price_snapshot_date" DATE,
    "news_article_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "disclosure_ids" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "indicator_date" DATE,
    "agents_run" INTEGER NOT NULL DEFAULT 0,
    "agents_failed" INTEGER NOT NULL DEFAULT 0,
    "total_cost_usd" DOUBLE PRECISION,
    "errors" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ai_analysis_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "agent_outputs" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "agent_name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "signal_label" TEXT,
    "confidence_score" DOUBLE PRECISION,
    "risk_score" DOUBLE PRECISION,
    "output_json" JSONB,
    "reasoning_text" TEXT,
    "model_name" TEXT,
    "model_version" TEXT,
    "prompt_version" TEXT,
    "prompt_tokens" INTEGER,
    "completion_tokens" INTEGER,
    "cost_usd" DOUBLE PRECISION,
    "errors" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_outputs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ai_analysis_runs_symbol_idx" ON "ai_analysis_runs"("symbol");

-- CreateIndex
CREATE INDEX "ai_analysis_runs_created_at_idx" ON "ai_analysis_runs"("created_at");

-- CreateIndex
CREATE INDEX "ai_analysis_runs_status_idx" ON "ai_analysis_runs"("status");

-- CreateIndex
CREATE INDEX "agent_outputs_run_id_idx" ON "agent_outputs"("run_id");

-- CreateIndex
CREATE INDEX "agent_outputs_symbol_idx" ON "agent_outputs"("symbol");

-- CreateIndex
CREATE INDEX "agent_outputs_agent_name_idx" ON "agent_outputs"("agent_name");

-- AddForeignKey
ALTER TABLE "agent_outputs" ADD CONSTRAINT "agent_outputs_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "ai_analysis_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
