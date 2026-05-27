'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import {
  FlaskConical, ChevronDown, ChevronUp, Loader2, Trash2,
  TrendingUp, TrendingDown, BarChart2, AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Types ────────────────────────────────────────────────────────────────────

type BacktestRun = {
  id: string;
  symbol: string;
  strategy: string;
  strategyParams: Record<string, unknown>;
  dateFrom: string;
  dateTo: string;
  status: string;
  barsUsed: number | null;
  durationMs: number | null;
  errors: string | null;
  createdAt: string;
  result: {
    totalTrades: number;
    winRate: number | null;
    totalReturnPct: number | null;
    maxDrawdownPct: number | null;
    sharpeRatio: number | null;
    disclaimer: string;
  } | null;
};

type BacktestDetail = {
  id: string;
  symbol: string;
  strategy: string;
  strategyParams: Record<string, unknown>;
  dateFrom: string;
  dateTo: string;
  status: string;
  barsUsed: number | null;
  durationMs: number | null;
  errors: string | null;
  createdAt: string;
  startedAt: string | null;
  completedAt: string | null;
  result: {
    id: string;
    totalTrades: number;
    winningTrades: number;
    losingTrades: number;
    winRate: number | null;
    totalReturnPct: number | null;
    annualizedReturn: number | null;
    avgWinPct: number | null;
    avgLossPct: number | null;
    profitFactor: number | null;
    maxDrawdownPct: number | null;
    sharpeRatio: number | null;
    maxConsecLosses: number | null;
    startPrice: number | null;
    endPrice: number | null;
    buyHoldReturn: number | null;
    disclaimer: string;
  } | null;
  signals: Array<{
    id: string;
    signalDate: string;
    signalType: string;
    price: number;
    pnlPct: number | null;
    reasonCode: string | null;
    reasonText: string | null;
  }>;
};

// ── Constants ────────────────────────────────────────────────────────────────

const STRATEGIES = [
  { value: 'ma_crossover', label: 'MA Crossover' },
  { value: 'rsi_threshold', label: 'RSI Threshold' },
  { value: 'vol_disclosure', label: 'Volume + Disclosure' },
] as const;

const STRATEGY_PARAMS: Record<string, Array<{ key: string; label: string; default: number; step?: number }>> = {
  ma_crossover: [
    { key: 'fast', label: 'Fast MA', default: 20 },
    { key: 'slow', label: 'Slow MA', default: 50 },
  ],
  rsi_threshold: [
    { key: 'period', label: 'RSI Period', default: 14 },
    { key: 'buy_level', label: 'Buy Level', default: 30 },
    { key: 'sell_level', label: 'Sell Level', default: 70 },
  ],
  vol_disclosure: [
    { key: 'vol_spike_ratio', label: 'Vol Spike Ratio', default: 2.0, step: 0.1 },
    { key: 'hold_days', label: 'Hold Days', default: 5 },
  ],
};

// Default date range: last 2 years
function defaultDateFrom() {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 2);
  return d.toISOString().split('T')[0];
}
function defaultDateTo() {
  return new Date().toISOString().split('T')[0];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function pct(v: number | null | undefined, decimals = 1) {
  if (v == null) return '—';
  return `${v >= 0 ? '+' : ''}${v.toFixed(decimals)}%`;
}

function fmt(v: number | null | undefined, decimals = 2) {
  if (v == null) return '—';
  return v.toFixed(decimals);
}

function winRateColor(rate: number | null | undefined) {
  if (rate == null) return 'text-muted-foreground';
  if (rate >= 0.6) return 'text-emerald-400';
  if (rate >= 0.4) return 'text-amber-400';
  return 'text-red-400';
}

function returnColor(ret: number | null | undefined) {
  if (ret == null) return 'text-muted-foreground';
  return ret >= 0 ? 'text-emerald-400' : 'text-red-400';
}

function drawdownColor(dd: number | null | undefined) {
  if (dd == null) return 'text-muted-foreground';
  const abs = Math.abs(dd);
  if (abs < 10) return 'text-emerald-400';
  if (abs < 20) return 'text-amber-400';
  return 'text-red-400';
}

function strategyLabel(strategy: string) {
  return STRATEGIES.find(s => s.value === strategy)?.label ?? strategy;
}

// ── Status chip ──────────────────────────────────────────────────────────────

function StatusChip({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    completed: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
    running: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30',
    failed: 'text-red-400 bg-red-400/10 border-red-400/30',
    pending: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
  };
  return (
    <span className={cn(
      'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium',
      cfg[status] ?? 'text-muted-foreground bg-muted/30 border-border',
    )}>
      {status === 'running' && <Loader2 className="h-2.5 w-2.5 animate-spin" />}
      {status}
    </span>
  );
}

// ── Disclaimer ───────────────────────────────────────────────────────────────

function Disclaimer() {
  return (
    <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-400/80">
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <span>
          Backtesting uses historical data only. Past performance does not guarantee future results.
          This is for educational/informational purposes only, not financial advice. All investments involve risk.
        </span>
      </div>
    </div>
  );
}

// ── Run Form ─────────────────────────────────────────────────────────────────

function RunForm({ onSuccess }: { onSuccess: () => void }) {
  const [open, setOpen] = React.useState(true);
  const [symbol, setSymbol] = React.useState('');
  const [strategy, setStrategy] = React.useState<string>('ma_crossover');
  const [params, setParams] = React.useState<Record<string, number>>({});
  const [dateFrom, setDateFrom] = React.useState(defaultDateFrom());
  const [dateTo, setDateTo] = React.useState(defaultDateTo());

  const currentDefs = STRATEGY_PARAMS[strategy] ?? [];

  // When strategy changes, reset params to defaults
  React.useEffect(() => {
    const defaults: Record<string, number> = {};
    (STRATEGY_PARAMS[strategy] ?? []).forEach(p => { defaults[p.key] = p.default; });
    setParams(defaults);
  }, [strategy]);

  const mutation = useMutation({
    mutationFn: () => api.backtesting.create({
      symbol: symbol.trim().toUpperCase(),
      strategy,
      strategyParams: params as Record<string, unknown>,
      dateFrom,
      dateTo,
    }),
    onSuccess: () => {
      onSuccess();
      setSymbol('');
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!symbol.trim()) return;
    mutation.mutate();
  }

  return (
    <GlassCard>
      <button
        className="flex w-full items-center justify-between p-5 text-sm font-semibold"
        onClick={() => setOpen(v => !v)}
        type="button"
      >
        <div className="flex items-center gap-2">
          <FlaskConical className="h-4 w-4 text-primary" />
          New Backtest
        </div>
        {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
      </button>

      {open && (
        <form onSubmit={handleSubmit} className="border-t border-border/50 p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Symbol */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Symbol</label>
              <input
                type="text"
                value={symbol}
                onChange={e => setSymbol(e.target.value.toUpperCase())}
                placeholder="e.g. COMI"
                required
                className="h-9 rounded-lg border border-border/50 bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {/* Strategy */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Strategy</label>
              <select
                value={strategy}
                onChange={e => setStrategy(e.target.value)}
                className="h-9 rounded-lg border border-border/50 bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              >
                {STRATEGIES.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>

            {/* Date From */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date From</label>
              <input
                type="date"
                value={dateFrom}
                onChange={e => setDateFrom(e.target.value)}
                required
                className="h-9 rounded-lg border border-border/50 bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>

            {/* Date To */}
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-medium text-muted-foreground">Date To</label>
              <input
                type="date"
                value={dateTo}
                onChange={e => setDateTo(e.target.value)}
                required
                className="h-9 rounded-lg border border-border/50 bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
              />
            </div>
          </div>

          {/* Strategy Params */}
          {currentDefs.length > 0 && (
            <div className="flex flex-wrap gap-4">
              {currentDefs.map(def => (
                <div key={def.key} className="flex flex-col gap-1.5 min-w-[120px]">
                  <label className="text-xs font-medium text-muted-foreground">{def.label}</label>
                  <input
                    type="number"
                    value={params[def.key] ?? def.default}
                    step={def.step ?? 1}
                    onChange={e => setParams(prev => ({ ...prev, [def.key]: parseFloat(e.target.value) }))}
                    className="h-9 rounded-lg border border-border/50 bg-background/50 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-primary/30"
                  />
                </div>
              ))}
            </div>
          )}

          {mutation.isError && (
            <p className="text-xs text-red-400">
              {(mutation.error as Error)?.message ?? 'Failed to create backtest run.'}
            </p>
          )}

          <button
            type="submit"
            disabled={mutation.isPending || !symbol.trim()}
            className={cn(
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors',
              'bg-primary text-primary-foreground hover:bg-primary/90',
              'disabled:opacity-50 disabled:cursor-not-allowed',
            )}
          >
            {mutation.isPending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {mutation.isPending ? 'Queuing…' : 'Run Backtest'}
          </button>
        </form>
      )}
    </GlassCard>
  );
}

// ── Results Panel ────────────────────────────────────────────────────────────

function ResultsPanel({ runId }: { runId: string }) {
  const { data, isLoading } = useQuery({
    queryKey: ['backtest-detail', runId],
    queryFn: () => api.backtesting.getById(runId),
    refetchInterval: (query) => {
      const d = query.state.data as BacktestDetail | null | undefined;
      if (!d) return 5_000;
      return d.status === 'running' || d.status === 'pending' ? 5_000 : false;
    },
  });

  if (isLoading) {
    return (
      <div className="p-6 space-y-3">
        {[...Array(4)].map((_, i) => <div key={i} className="h-8 rounded shimmer" />)}
      </div>
    );
  }

  if (!data) return <div className="p-6 text-sm text-muted-foreground">Run not found.</div>;

  if (data.status === 'pending' || data.status === 'running') {
    return (
      <div className="p-6 flex items-center gap-3 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
        Backtest is {data.status} — results will appear automatically…
      </div>
    );
  }

  if (data.status === 'failed') {
    return (
      <div className="p-6 space-y-2">
        <p className="text-sm text-red-400 font-medium">Backtest failed</p>
        {data.errors && <p className="text-xs text-muted-foreground font-mono">{data.errors}</p>}
      </div>
    );
  }

  const r = data.result;
  if (!r) return <div className="p-6 text-sm text-muted-foreground">No result data available.</div>;

  const signals = data.signals.slice(0, 50);

  return (
    <div className="p-5 space-y-5 border-t border-border/30">
      {/* Metric cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Trades', value: r.totalTrades.toString(), color: 'text-foreground' },
          { label: 'Win Rate', value: r.winRate != null ? `${(r.winRate * 100).toFixed(1)}%` : '—', color: winRateColor(r.winRate) },
          { label: 'Total Return', value: pct(r.totalReturnPct), color: returnColor(r.totalReturnPct) },
          { label: 'Max Drawdown', value: pct(r.maxDrawdownPct), color: drawdownColor(r.maxDrawdownPct) },
          { label: 'Profit Factor', value: fmt(r.profitFactor), color: r.profitFactor != null && r.profitFactor >= 1.5 ? 'text-emerald-400' : r.profitFactor != null && r.profitFactor >= 1 ? 'text-amber-400' : 'text-red-400' },
          { label: 'Sharpe Ratio', value: fmt(r.sharpeRatio), color: r.sharpeRatio != null && r.sharpeRatio >= 1 ? 'text-emerald-400' : r.sharpeRatio != null && r.sharpeRatio >= 0.5 ? 'text-amber-400' : 'text-muted-foreground' },
        ].map(card => (
          <div key={card.label} className="rounded-xl border border-border/40 bg-background/30 p-3">
            <p className="text-[10px] text-muted-foreground mb-1">{card.label}</p>
            <p className={cn('text-lg font-bold tabular-nums', card.color)}>{card.value}</p>
          </div>
        ))}
      </div>

      {/* Buy & Hold comparison */}
      {r.totalReturnPct != null && r.buyHoldReturn != null && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Strategy vs Buy &amp; Hold</p>
          <div className="space-y-1.5">
            {[
              { label: `Backtest Return`, value: r.totalReturnPct, color: 'bg-primary' },
              { label: 'Buy & Hold Return', value: r.buyHoldReturn, color: 'bg-slate-500' },
            ].map(bar => {
              const max = Math.max(Math.abs(r.totalReturnPct ?? 0), Math.abs(r.buyHoldReturn ?? 0), 1);
              const width = Math.min(100, (Math.abs(bar.value) / max) * 100);
              return (
                <div key={bar.label} className="flex items-center gap-3">
                  <span className="text-xs text-muted-foreground w-36 shrink-0">{bar.label}</span>
                  <div className="flex-1 h-4 rounded bg-background/40 overflow-hidden">
                    <div
                      className={cn('h-full rounded transition-all', bar.color)}
                      style={{ width: `${width}%` }}
                    />
                  </div>
                  <span className={cn('text-xs tabular-nums w-16 text-right', returnColor(bar.value))}>
                    {pct(bar.value)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Signals table */}
      {signals.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-muted-foreground">Historical Signals (first 50)</p>
            <p className="text-[10px] text-amber-400/70 italic">Historical signals for analysis only. Not trading recommendations.</p>
          </div>
          <div className="overflow-x-auto rounded-xl border border-border/30">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/30">
                  <th className="text-left px-3 py-2 text-[10px] font-medium text-muted-foreground">Date</th>
                  <th className="text-left px-3 py-2 text-[10px] font-medium text-muted-foreground">Type</th>
                  <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground">Price</th>
                  <th className="text-right px-3 py-2 text-[10px] font-medium text-muted-foreground">P&amp;L %</th>
                </tr>
              </thead>
              <tbody>
                {signals.map(sig => (
                  <tr key={sig.id} className="border-b border-border/20 hover:bg-white/[0.02]">
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">
                      {new Date(sig.signalDate).toLocaleDateString('en-EG', { dateStyle: 'short' })}
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn(
                        'inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold',
                        sig.signalType === 'buy'
                          ? 'bg-emerald-500/10 text-emerald-400'
                          : sig.signalType === 'sell'
                          ? 'bg-red-500/10 text-red-400'
                          : 'bg-slate-500/10 text-slate-400',
                      )}>
                        {sig.signalType.toUpperCase()}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{sig.price.toFixed(2)}</td>
                    <td className={cn('px-3 py-2 text-right tabular-nums', returnColor(sig.pnlPct))}>
                      {pct(sig.pnlPct)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inner disclaimer */}
      <div className="rounded-lg border border-amber-400/20 bg-amber-400/5 px-3 py-2 text-[10px] text-amber-400/70">
        {r.disclaimer}
      </div>
    </div>
  );
}

// ── Recent Runs Table ────────────────────────────────────────────────────────

function RecentRunsTable({ runs, isLoading, onDelete }: {
  runs: BacktestRun[] | undefined;
  isLoading: boolean;
  onDelete: (id: string) => void;
}) {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  function toggle(run: BacktestRun) {
    if (run.status !== 'completed') return;
    setExpandedId(prev => prev === run.id ? null : run.id);
  }

  return (
    <GlassCard>
      <div className="flex items-center gap-2 p-4 border-b border-border/50">
        <BarChart2 className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold">Recent Backtest Runs</span>
        <span className="ml-auto text-xs text-muted-foreground">Auto-refreshes every 10s</span>
      </div>

      {isLoading ? (
        <div className="space-y-2 p-4">
          {[...Array(6)].map((_, i) => <div key={i} className="h-10 rounded shimmer" />)}
        </div>
      ) : runs?.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border/50">
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Symbol</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Strategy</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Trades</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Win Rate</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Return</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Drawdown</th>
                <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Sharpe</th>
                <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden xl:table-cell">Date</th>
                <th className="px-4 py-2.5" />
              </tr>
            </thead>
            <tbody>
              {runs.map(run => (
                <React.Fragment key={run.id}>
                  <tr
                    className={cn(
                      'border-b border-border/30 transition-colors',
                      run.status === 'completed' ? 'cursor-pointer hover:bg-white/[0.02]' : '',
                    )}
                    onClick={() => toggle(run)}
                  >
                    <td className="px-4 py-3">
                      <span className="font-mono text-sm font-semibold text-primary">{run.symbol}</span>
                    </td>
                    <td className="px-4 py-3 hidden sm:table-cell">
                      <span className="text-xs text-muted-foreground">{strategyLabel(run.strategy)}</span>
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={run.status} />
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs hidden md:table-cell">
                      {run.result?.totalTrades ?? '—'}
                    </td>
                    <td className={cn('px-4 py-3 text-right tabular-nums text-xs hidden md:table-cell', winRateColor(run.result?.winRate))}>
                      {run.result?.winRate != null ? `${(run.result.winRate * 100).toFixed(1)}%` : '—'}
                    </td>
                    <td className={cn('px-4 py-3 text-right tabular-nums text-xs', returnColor(run.result?.totalReturnPct))}>
                      {pct(run.result?.totalReturnPct)}
                    </td>
                    <td className={cn('px-4 py-3 text-right tabular-nums text-xs hidden lg:table-cell', drawdownColor(run.result?.maxDrawdownPct))}>
                      {pct(run.result?.maxDrawdownPct)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-xs hidden lg:table-cell text-muted-foreground">
                      {run.result?.sharpeRatio != null ? run.result.sharpeRatio.toFixed(2) : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground hidden xl:table-cell">
                      {new Date(run.createdAt).toLocaleString('en-EG', { dateStyle: 'short', timeStyle: 'short' })}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {run.status === 'completed' && (
                          expandedId === run.id
                            ? <ChevronUp className="h-4 w-4 text-muted-foreground" />
                            : <ChevronDown className="h-4 w-4 text-muted-foreground" />
                        )}
                        <button
                          onClick={(e) => { e.stopPropagation(); onDelete(run.id); }}
                          className="text-muted-foreground hover:text-red-400 transition-colors p-1"
                          title="Delete run"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {expandedId === run.id && (
                    <tr className="border-b border-border/30">
                      <td colSpan={10} className="bg-background/20">
                        <ResultsPanel runId={run.id} />
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="p-12 text-center">
          <FlaskConical className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No backtest runs yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Use the form above to run your first backtest.</p>
        </div>
      )}
    </GlassCard>
  );
}

// ── Main Dashboard ───────────────────────────────────────────────────────────

export default function BacktestingDashboard() {
  const queryClient = useQueryClient();

  const { data: runs, isLoading } = useQuery({
    queryKey: ['backtest-recent'],
    queryFn: () => api.backtesting.recent(30),
    refetchInterval: 10_000,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.backtesting.deleteRun(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['backtest-recent'] });
    },
  });

  function handleSuccess() {
    queryClient.invalidateQueries({ queryKey: ['backtest-recent'] });
  }

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        icon={<FlaskConical className="h-5 w-5" />}
        title="Backtesting"
        subtitle="Run historical strategy simulations on EGX price data"
      />

      {/* Top disclaimer — always visible */}
      <Disclaimer />

      {/* Run form */}
      <RunForm onSuccess={handleSuccess} />

      {/* Recent runs table */}
      <RecentRunsTable
        runs={runs}
        isLoading={isLoading}
        onDelete={(id) => deleteMutation.mutate(id)}
      />

      <p className="text-xs text-muted-foreground/50 text-center">
        This is decision-support analysis only, not financial advice. All investments involve risk.
      </p>
    </div>
  );
}
