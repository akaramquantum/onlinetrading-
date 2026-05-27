-- CreateTable
CREATE TABLE "admin_action_audits" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT,
    "user_id" TEXT,
    "action" TEXT NOT NULL,
    "target_type" TEXT,
    "target_id" TEXT,
    "reason" TEXT,
    "result_json" JSONB,
    "ip_address" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "admin_action_audits_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "admin_action_audits_tenant_id_idx" ON "admin_action_audits"("tenant_id");

-- CreateIndex
CREATE INDEX "admin_action_audits_created_at_idx" ON "admin_action_audits"("created_at");
