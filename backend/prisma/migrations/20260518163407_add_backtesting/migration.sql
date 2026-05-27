-- CreateTable
CREATE TABLE "backtest_runs" (
    "id" TEXT NOT NULL,
    "tenant_id" TEXT,
    "user_id" TEXT,
    "symbol" TEXT NOT NULL,
    "strategy" TEXT NOT NULL,
    "strategy_params" JSONB NOT NULL,
    "date_from" DATE NOT NULL,
    "date_to" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "started_at" TIMESTAMP(3),
    "completed_at" TIMESTAMP(3),
    "duration_ms" INTEGER,
    "bars_used" INTEGER,
    "errors" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backtest_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backtest_results" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "strategy" TEXT NOT NULL,
    "total_trades" INTEGER NOT NULL DEFAULT 0,
    "winning_trades" INTEGER NOT NULL DEFAULT 0,
    "losing_trades" INTEGER NOT NULL DEFAULT 0,
    "win_rate" DOUBLE PRECISION,
    "total_return_pct" DOUBLE PRECISION,
    "annualized_return" DOUBLE PRECISION,
    "avg_win_pct" DOUBLE PRECISION,
    "avg_loss_pct" DOUBLE PRECISION,
    "profit_factor" DOUBLE PRECISION,
    "max_drawdown_pct" DOUBLE PRECISION,
    "sharpe_ratio" DOUBLE PRECISION,
    "max_consec_losses" INTEGER,
    "start_price" DOUBLE PRECISION,
    "end_price" DOUBLE PRECISION,
    "buy_hold_return" DOUBLE PRECISION,
    "disclaimer" TEXT NOT NULL DEFAULT 'Backtesting uses historical data. Past performance does not guarantee future results. This is for educational purposes only, not financial advice.',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backtest_results_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "backtest_signals" (
    "id" TEXT NOT NULL,
    "run_id" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "signal_date" DATE NOT NULL,
    "signal_type" TEXT NOT NULL,
    "price" DOUBLE PRECISION NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL DEFAULT 1.0,
    "reason_code" TEXT,
    "reason_text" TEXT,
    "pnl_pct" DOUBLE PRECISION,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backtest_signals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backtest_runs_symbol_idx" ON "backtest_runs"("symbol");

-- CreateIndex
CREATE INDEX "backtest_runs_tenant_id_idx" ON "backtest_runs"("tenant_id");

-- CreateIndex
CREATE INDEX "backtest_runs_created_at_idx" ON "backtest_runs"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "backtest_results_run_id_key" ON "backtest_results"("run_id");

-- CreateIndex
CREATE INDEX "backtest_results_symbol_idx" ON "backtest_results"("symbol");

-- CreateIndex
CREATE INDEX "backtest_signals_run_id_idx" ON "backtest_signals"("run_id");

-- CreateIndex
CREATE INDEX "backtest_signals_symbol_idx" ON "backtest_signals"("symbol");

-- CreateIndex
CREATE INDEX "backtest_signals_signal_date_idx" ON "backtest_signals"("signal_date");

-- AddForeignKey
ALTER TABLE "backtest_results" ADD CONSTRAINT "backtest_results_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "backtest_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backtest_signals" ADD CONSTRAINT "backtest_signals_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "backtest_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
