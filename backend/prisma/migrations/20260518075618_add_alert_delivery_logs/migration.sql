-- CreateTable
CREATE TABLE "alert_delivery_logs" (
    "id" TEXT NOT NULL,
    "rule_id" TEXT NOT NULL,
    "tenant_id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "rule_type" TEXT NOT NULL,
    "trigger_value" DOUBLE PRECISION,
    "trigger_detail" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'in_app',
    "status" TEXT NOT NULL DEFAULT 'pending',
    "sent_at" TIMESTAMP(3),
    "read_at" TIMESTAMP(3),
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "alert_delivery_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "alert_delivery_logs_tenant_id_idx" ON "alert_delivery_logs"("tenant_id");

-- CreateIndex
CREATE INDEX "alert_delivery_logs_user_id_idx" ON "alert_delivery_logs"("user_id");

-- CreateIndex
CREATE INDEX "alert_delivery_logs_rule_id_idx" ON "alert_delivery_logs"("rule_id");

-- CreateIndex
CREATE INDEX "alert_delivery_logs_created_at_idx" ON "alert_delivery_logs"("created_at");

-- AddForeignKey
ALTER TABLE "alert_delivery_logs" ADD CONSTRAINT "alert_delivery_logs_rule_id_fkey" FOREIGN KEY ("rule_id") REFERENCES "alert_rules"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_delivery_logs" ADD CONSTRAINT "alert_delivery_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "alert_delivery_logs" ADD CONSTRAINT "alert_delivery_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
