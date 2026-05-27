-- AlterTable
ALTER TABLE "securities" ADD COLUMN     "is_egx100" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_egx30" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "is_egx70" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "last_change_pct" DOUBLE PRECISION,
ADD COLUMN     "last_volume" BIGINT;

-- CreateIndex
CREATE INDEX "securities_is_egx30_idx" ON "securities"("is_egx30");

-- CreateIndex
CREATE INDEX "securities_status_idx" ON "securities"("status");
