-- CreateTable
CREATE TABLE "price_intraday" (
    "id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "captured_at" TIMESTAMP(3) NOT NULL,
    "last_price" DOUBLE PRECISION NOT NULL,
    "change" DOUBLE PRECISION,
    "change_pct" DOUBLE PRECISION,
    "volume" BIGINT,
    "source_name" TEXT NOT NULL DEFAULT 'mubasher',
    "is_delayed" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_intraday_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_intraday_symbol_captured_at_idx" ON "price_intraday"("symbol", "captured_at");

-- CreateIndex
CREATE INDEX "price_intraday_captured_at_idx" ON "price_intraday"("captured_at");
