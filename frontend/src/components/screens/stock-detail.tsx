'use client';

import * as React from 'react';
import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  TrendingUp, TrendingDown, AlertCircle, Zap, Users2,
  ArrowUp, ArrowDown, Radio, Star, Bell, ArrowLeft, BarChart3,
  Activity, Calendar,
} from 'lucide-react';
import { api } from '@/lib/api';
import { GlassCard } from '@/components/shared/glass-card';
import { TrendBadge, RsiGauge, MacdIndicator, TechnicalScoreBar } from '@/components/shared/indicator-badge';
import { AiDecisionCard } from '@/components/shared/ai-decision-card';
import { DataFreshness } from '@/components/shared/data-freshness';
import { ConsiderationsPanel } from '@/components/shared/considerations-panel';
import { cn } from '@/lib/utils';

const AI_DISCLAIMER =
  'This is decision-support analysis only, not financial advice. All investments involve risk.';

// ─── Time range tabs ─────────────────────────────────────────────────────────
type Range = 'TODAY' | 'WEEK' | 'MONTH' | '6M' | 'YEAR' | '5Y';
const RANGE_TABS: { key: Range; label: string; days: number; live?: boolean }[] = [
  { key: 'TODAY', label: 'Today',     days: 5,    live: true },
  { key: 'WEEK',  label: 'Week',      days: 7   },
  { key: 'MONTH', label: 'Month',     days: 30  },
  { key: '6M',    label: '6 Months',  days: 180 },
  { key: 'YEAR',  label: 'Year',      days: 365 },
  { key: '5Y',    label: '5 Years',   days: 1825 },
];

// ─── helpers ─────────────────────────────────────────────────────────────────
function fmtPrice(v: number | null | undefined): string {
  if (v == null) return '—';
  return v.toFixed(v < 10 ? 3 : 2);
}
function fmtPct(v: number | null | undefined): string {
  if (v == null) return '—';
  return `${v > 0 ? '+' : ''}${v.toFixed(2)}%`;
}
function fmtVolume(v: string | number | null | undefined): string {
  if (v == null) return '—';
  const n = typeof v === 'string' ? Number(v) : v;
  if (!isFinite(n) || n === 0) return '—';
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(Math.round(n));
}

// ─── Tiny sparkline next to the hero price ──────────────────────────────────
function HeroSparkline({ bars, up }: { bars: Array<{ close: number | null }>; up: boolean }) {
  const values = bars.map((b) => b.close).filter((v): v is number => v != null);
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const W = 160, H = 40;
  const points = values.map((v, i) => {
    const x = (i / (values.length - 1)) * W;
    const y = H - ((v - min) / range) * H;
    return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');
  const stroke = up ? '#10b981' : '#ef4444';
  const fill = up ? 'rgba(16,185,129,0.20)' : 'rgba(239,68,68,0.20)';
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-10 w-40" preserveAspectRatio="none">
      <path d={`${points} L ${W} ${H} L 0 ${H} Z`} fill={fill} />
      <path d={points} fill="none" stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

// ─── Horizontal range bar (Day or 52w) ──────────────────────────────────────
function RangeBar({
  label, low, current, high, accent = 'primary',
}: {
  label: string;
  low: number | null | undefined;
  current: number | null | undefined;
  high: number | null | undefined;
  accent?: 'primary' | 'amber';
}) {
  if (low == null || high == null || current == null || high <= low) {
    return null;
  }
  const pct = Math.max(0, Math.min(100, ((current - low) / (high - low)) * 100));
  const dotCls = accent === 'amber' ? 'bg-amber-400 ring-amber-400/40' : 'bg-primary ring-primary/40';
  return (
    <div className="flex items-center gap-3">
      <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold min-w-[80px]">
        {label}
      </span>
      <span className="text-xs tabular-nums text-muted-foreground w-14 text-right">{fmtPrice(low)}</span>
      <div className="relative flex-1 h-1.5 rounded-full bg-gradient-to-r from-red-500/30 via-amber-500/30 to-emerald-500/30">
        <div
          className={cn('absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full ring-2 ring-offset-2 ring-offset-background', dotCls)}
          style={{ left: `${pct}%` }}
        />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground w-14">{fmtPrice(high)}</span>
    </div>
  );
}

// ─── Quick stat tile (day stats strip) ──────────────────────────────────────
function StatTile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="px-4 py-2 border-r border-border/30 last:border-r-0">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">{label}</p>
      <p className="text-sm font-semibold tabular-nums mt-0.5">{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground/60 mt-0.5">{sub}</p>}
    </div>
  );
}

function MaRow({ label, price, ma }: { label: string; price: number; ma: number | null }) {
  if (!ma) return null;
  const above = price > ma;
  const diff = ((price - ma) / ma) * 100;
  return (
    <div className="flex items-center justify-between py-1.5 text-xs border-b border-border/20 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <div className="flex items-center gap-2">
        <span className="tabular-nums text-foreground/80">{ma.toFixed(2)}</span>
        <span className={cn(
          'rounded px-1.5 py-0.5 text-[10px] font-medium tabular-nums',
          above ? 'text-emerald-400 bg-emerald-400/10' : 'text-red-400 bg-red-400/10',
        )}>
          {above ? '▲' : '▼'} {Math.abs(diff).toFixed(1)}%
        </span>
      </div>
    </div>
  );
}

// ─── AI freshness banner ─────────────────────────────────────────────────────
function AiFreshnessBanner({
  completedAt, sessionOpen, onRefresh,
}: { completedAt: string; sessionOpen: boolean; onRefresh: () => void }) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const ts = new Date(completedAt).getTime();
  const ageMin = Math.max(0, Math.floor((now - ts) / 60_000));
  const ageHr = Math.floor(ageMin / 60);

  // Stale rules: during market hours, > 30 min old is stale. Otherwise > 4 hours.
  const isStale = sessionOpen ? ageMin > 30 : ageMin > 240;
  const ageLabel =
    ageMin < 1 ? 'just now' :
    ageMin < 60 ? `${ageMin}m ago` :
    ageHr < 24  ? `${ageHr}h ${ageMin % 60}m ago` :
    `${Math.floor(ageHr / 24)}d ago`;

  return (
    <div className={cn(
      'flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs',
      isStale ? 'border-amber-500/30 bg-amber-500/5' : 'border-border/40 bg-card/40',
    )}>
      <div className="flex items-center gap-2">
        <Zap className={cn('h-3.5 w-3.5', isStale ? 'text-amber-400' : 'text-purple-400')} />
        <span className="font-medium">
          AI analysis last computed <span className="font-semibold tabular-nums">{ageLabel}</span>
        </span>
        {isStale && (
          <span className="rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Stale
          </span>
        )}
        {!isStale && sessionOpen && (
          <span className="rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
            Fresh
          </span>
        )}
      </div>
      <div className="flex items-center gap-3">
        <span className="text-[10px] text-muted-foreground">
          {sessionOpen
            ? 'Auto-refresh every 30 min while EGX is open'
            : 'Auto-refresh paused (EGX closed)'}
        </span>
        <button
          onClick={onRefresh}
          className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/15 px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/25 transition-colors"
        >
          <Zap className="h-3 w-3" />
          Refresh AI now
        </button>
      </div>
    </div>
  );
}

function StatRow({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="flex items-center justify-between py-2 border-b border-border/30 last:border-0">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className="text-right">
        <div className="text-sm font-medium tabular-nums">{value}</div>
        {sub && <div className="text-[10px] text-muted-foreground">{sub}</div>}
      </div>
    </div>
  );
}

// ─── Main component ──────────────────────────────────────────────────────────
export function StockDetail({ symbol }: { symbol: string }) {
  const [range, setRange] = React.useState<Range>('MONTH');
  const days = RANGE_TABS.find((r) => r.key === range)?.days ?? 30;

  const { data: security, isLoading: loadingSec } = useQuery({
    queryKey: ['security', symbol],
    queryFn: () => api.market.security(symbol),
    refetchInterval: 30_000,
  });

  const { data: indicators, isLoading: loadingInd } = useQuery({
    queryKey: ['indicators', symbol],
    queryFn: () => api.indicators.getLatest(symbol),
    staleTime: 5 * 60_000,
  });

  const isTodayTab = range === 'TODAY';

  const { data: priceHistory } = useQuery({
    queryKey: ['priceHistory', symbol, days],
    queryFn: () => api.market.history(symbol, days),
    staleTime: 60_000,
    enabled: !isTodayTab,
  });

  // Today tab: intraday snapshots (5-min poll from Mubasher, ~15-min delayed)
  const { data: intradayBars } = useQuery({
    queryKey: ['intraday', symbol],
    queryFn: () => api.market.intraday(symbol, 8),
    refetchInterval: 60_000,
    enabled: isTodayTab,
  });

  const { data: analysisData, isLoading: loadingAnalysis } = useQuery({
    queryKey: ['analysis', symbol],
    queryFn: () => api.analysis.getLatest(symbol),
    staleTime: 5 * 60_000,
  });

  const { data: socialHype } = useQuery({
    queryKey: ['social-hype', symbol],
    queryFn: () => api.social.hypeScore(symbol),
    staleTime: 5 * 60_000,
  });

  const { data: heartbeat } = useQuery({
    queryKey: ['market-heartbeat'],
    queryFn: api.market.heartbeat,
    refetchInterval: 10_000,
  });

  const triggerAnalysis = async () => {
    try { await api.analysis.trigger(symbol); } catch { /* fired */ }
  };

  const chartRef = useRef<HTMLDivElement>(null);
  const chartInstance = useRef<any>(null);

  // Derived values from the latest bar (must be declared before useEffect uses them)
  const sec = security;
  const latestBar: any = sec?.pricesDaily?.[0];
  const prevBar: any = sec?.pricesDaily?.[1];
  const price = sec?.lastPriceEgp ?? latestBar?.close ?? null;
  const changePct = (sec as any)?.lastChangePct ?? null;
  const changeAbs = changePct != null && prevBar?.close
    ? (price ?? 0) - prevBar.close
    : null;
  const isUp = (changePct ?? 0) >= 0;
  const isOpen = heartbeat?.sessionStatus === 'open';

  // 52-week range (computed from priceHistory if 1Y+ loaded, else from 30-day window)
  const histHigh = (priceHistory ?? []).map((b: any) => b.high).filter((v: any): v is number => v != null);
  const histLow = (priceHistory ?? []).map((b: any) => b.low).filter((v: any): v is number => v != null);
  const r52High = histHigh.length ? Math.max(...histHigh) : null;
  const r52Low = histLow.length ? Math.min(...histLow) : null;

  const ind: any = indicators;

  useEffect(() => {
    const hasIntraday = isTodayTab && intradayBars && intradayBars.length > 1;
    const hasDaily = !isTodayTab && priceHistory && priceHistory.length > 0;
    if (!chartRef.current || (!hasIntraday && !hasDaily)) return;

    let chart: any;

    import('lightweight-charts').then(({ createChart }) => {
      if (!chartRef.current) return;
      chartRef.current.innerHTML = '';

      chart = createChart(chartRef.current, {
        width: chartRef.current.clientWidth,
        height: 380,
        layout: { background: { color: 'transparent' }, textColor: '#94a3b8', fontFamily: 'inherit' },
        grid: {
          vertLines: { color: 'rgba(148,163,184,0.06)' },
          horzLines: { color: 'rgba(148,163,184,0.06)' },
        },
        crosshair: { mode: 1 },
        rightPriceScale: { borderColor: 'rgba(148,163,184,0.2)', scaleMargins: { top: 0.05, bottom: 0.1 } },
        timeScale: { borderColor: 'rgba(148,163,184,0.2)', timeVisible: true, secondsVisible: false },
      });

      if (isTodayTab && intradayBars && intradayBars.length > 0) {
        // ── INTRADAY area chart (Robinhood-style) ─────────────────────────
        const prices = intradayBars.map((b: any) => b.lastPrice);
        const first = prices[0];
        const last = prices[prices.length - 1];
        const up = last >= first;
        const color = up ? '#10b981' : '#ef4444';

        const areaSeries = chart.addAreaSeries({
          lineColor: color,
          topColor: up ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)',
          bottomColor: 'rgba(0,0,0,0)',
          lineWidth: 2,
        });
        const seriesData = intradayBars
          .map((b: any) => ({
            time: Math.floor(new Date(b.capturedAt).getTime() / 1000) as any,
            value: b.lastPrice,
          }))
          .sort((a: any, b: any) => a.time - b.time);
        areaSeries.setData(seriesData);

        // Previous close reference line (dashed)
        if (prevBar?.close) {
          areaSeries.createPriceLine({
            price: prevBar.close,
            color: 'rgba(148,163,184,0.4)',
            lineWidth: 1,
            lineStyle: 2, // dashed
            axisLabelVisible: true,
            title: 'Prev close',
          });
        }
      } else if (priceHistory) {
        // ── DAILY candlestick chart ───────────────────────────────────────
        const candleSeries = chart.addCandlestickSeries({
          upColor: '#10b981', downColor: '#ef4444',
          wickUpColor: '#10b981', wickDownColor: '#ef4444',
          borderVisible: false,
        });
        const volumeSeries = chart.addHistogramSeries({
          priceFormat: { type: 'volume' },
          priceScaleId: '',
          color: 'rgba(59,130,246,0.4)',
        });
        volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });

        const candleData = priceHistory
          .filter((p: any) => p.open && p.high && p.low && p.close)
          .map((p: any) => ({
            time: new Date(p.sessionDate).toISOString().split('T')[0],
            open: p.open, high: p.high, low: p.low, close: p.close,
          }))
          .sort((a: any, b: any) => a.time.localeCompare(b.time));

        const volumeData = priceHistory
          .filter((p: any) => p.volume != null && Number(p.volume) > 0)
          .map((p: any) => ({
            time: new Date(p.sessionDate).toISOString().split('T')[0],
            value: Number(p.volume),
            color: p.close >= (p.open ?? p.close) ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)',
          }))
          .sort((a: any, b: any) => a.time.localeCompare(b.time));

        if (candleData.length > 0) candleSeries.setData(candleData);
        if (volumeData.length > 0) volumeSeries.setData(volumeData);
      }

      chart.timeScale().fitContent();
      chartInstance.current = chart;
    });

    return () => {
      if (chartInstance.current) { chartInstance.current.remove(); chartInstance.current = null; }
    };
  }, [isTodayTab, intradayBars, priceHistory, prevBar?.close]);

  return (
    <div className="flex flex-col gap-5 p-5 lg:p-6">

      {/* ── Top action bar ─────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Market
        </Link>
        <div className="flex items-center gap-2">
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card transition-all">
            <Star className="h-3.5 w-3.5" />
            Watch
          </button>
          <button className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card transition-all">
            <Bell className="h-3.5 w-3.5" />
            Set Alert
          </button>
          <button
            onClick={triggerAnalysis}
            className="inline-flex items-center gap-1.5 rounded-lg border border-primary/40 bg-primary/15 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/25 transition-all"
          >
            <Zap className="h-3.5 w-3.5" />
            Run AI Analysis
          </button>
        </div>
      </div>

      {/* ── HERO ──────────────────────────────────────────────────────────── */}
      <GlassCard className="p-5 lg:p-6 relative overflow-hidden">
        {/* Background accent gradient */}
        <div
          aria-hidden
          className={cn(
            'absolute inset-0 opacity-30 pointer-events-none',
            isUp ? 'bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent'
                 : 'bg-gradient-to-br from-red-500/10 via-transparent to-transparent',
          )}
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-6">
          {/* LEFT: identity + price */}
          <div>
            {/* Symbol row */}
            <div className="flex flex-wrap items-center gap-2 mb-2">
              <h1 className="text-3xl font-bold font-mono tracking-wider">{symbol}</h1>
              {sec?.sector && (
                <span className="rounded-full bg-primary/10 text-primary border border-primary/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  {sec.sector.nameEn}
                </span>
              )}
              {isOpen && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  </span>
                  Live · Market Open
                </span>
              )}
              {ind?.vol_spike && (
                <span className="rounded-full bg-amber-400/10 text-amber-400 border border-amber-400/30 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider animate-pulse">
                  ⚡ Volume Spike ×{ind.vol_spike_ratio?.toFixed(1)}
                </span>
              )}
            </div>

            {/* Company name English + Arabic */}
            <p className="text-base font-medium text-foreground">
              {loadingSec ? 'Loading…' : (sec?.companyNameEn ?? symbol)}
            </p>
            {sec?.companyNameAr && (
              <p className="text-sm text-muted-foreground mt-0.5" dir="rtl"
                 style={{ fontFamily: '"Cairo", "Tajawal", system-ui, sans-serif' }}>
                {sec.companyNameAr}
              </p>
            )}

            {/* Price row */}
            <div className="mt-4 flex flex-wrap items-end gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-5xl font-bold tabular-nums tracking-tight">
                  {fmtPrice(price)}
                </span>
                <span className="text-sm font-semibold text-muted-foreground">EGP</span>
              </div>
              {changePct != null && (
                <div className={cn(
                  'flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-semibold tabular-nums',
                  isUp ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                       : 'bg-red-500/10 text-red-400 border border-red-500/30',
                )}>
                  {isUp ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />}
                  {changeAbs != null && (
                    <span>{isUp ? '+' : ''}{changeAbs.toFixed(2)}</span>
                  )}
                  <span>({fmtPct(changePct)})</span>
                </div>
              )}
              <DataFreshness
                lastUpdated={sec?.lastUpdatedAt}
                sessionOpen={isOpen}
                resolution="daily"
              />
            </div>

            {/* Range bars */}
            {latestBar && (
              <div className="mt-4 space-y-2 max-w-xl">
                <RangeBar label="Day's Range" low={latestBar.low} current={price} high={latestBar.high} accent="amber" />
                <RangeBar label={`${range === '5Y' ? '5y Range' : range === 'YEAR' ? '1y Range' : 'Period Range'}`} low={r52Low} current={price} high={r52High} accent="primary" />
              </div>
            )}
          </div>

          {/* RIGHT: hero sparkline */}
          <div className="flex flex-col items-end justify-between min-w-[180px]">
            <div className="text-right">
              <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold mb-1">
                {RANGE_TABS.find((r) => r.key === range)?.label} trend
              </p>
              {priceHistory && priceHistory.length > 1 && (
                <HeroSparkline bars={priceHistory as any} up={isUp} />
              )}
            </div>
          </div>
        </div>
      </GlassCard>

      {/* ── DAY STATS STRIP ──────────────────────────────────────────────── */}
      {latestBar && (
        <GlassCard className="overflow-x-auto">
          <div className="flex items-stretch min-w-max">
            <StatTile label="Open"      value={fmtPrice(latestBar.open)} />
            <StatTile label="Day High"  value={<span className="text-emerald-400">{fmtPrice(latestBar.high)}</span>} />
            <StatTile label="Day Low"   value={<span className="text-red-400">{fmtPrice(latestBar.low)}</span>} />
            <StatTile label="Prev Close" value={fmtPrice(prevBar?.close)} />
            <StatTile label="Volume"    value={fmtVolume(latestBar.volume)} />
            <StatTile label="Avg Vol (20d)" value={fmtVolume(ind?.avg_vol20)} sub={ind?.vol_spike ? `${ind.vol_spike_ratio?.toFixed(1)}× spike` : undefined} />
            {r52High != null && <StatTile label="Period High" value={fmtPrice(r52High)} />}
            {r52Low != null && <StatTile label="Period Low"  value={fmtPrice(r52Low)} />}
            {ind?.rsi14 != null && (
              <StatTile
                label="RSI 14"
                value={
                  <span className={cn(
                    ind.rsi14 >= 70 ? 'text-red-400' :
                    ind.rsi14 <= 30 ? 'text-emerald-400' :
                    'text-foreground',
                  )}>{ind.rsi14.toFixed(0)}</span>
                }
                sub={ind.rsi14 >= 70 ? 'Overbought' : ind.rsi14 <= 30 ? 'Oversold' : 'Neutral'}
              />
            )}
            {ind?.technical_score != null && (
              <StatTile
                label="AI Score"
                value={
                  <span className={cn(
                    ind.technical_score >= 60 ? 'text-emerald-400' :
                    ind.technical_score <= 40 ? 'text-red-400' :
                    'text-foreground',
                  )}>{Math.round(ind.technical_score)}/100</span>
                }
                sub={ind.signal_label}
              />
            )}
          </div>
        </GlassCard>
      )}

      {/* ── CHART CARD with new range tabs ───────────────────────────────── */}
      <GlassCard className="p-4 lg:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold text-foreground">Price &amp; Volume</span>
            <span className="text-xs text-muted-foreground">
              · {priceHistory?.length ?? 0} bars
            </span>
            {range === 'TODAY' && (
              <span
                className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/10 text-amber-400 border border-amber-400/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider"
                title="Live intraday price snapshots from Mubasher.info, refreshed every 5 minutes. Mubasher publishes EGX with ~15-minute delay — the same lag every free Egyptian broker app shows."
              >
                <Activity className="h-3 w-3" />
                {intradayBars && intradayBars.length > 0
                  ? `Live · ${intradayBars.length} snapshots today · ~15 min delayed`
                  : 'Live snapshots — waiting for next 5-min poll'}
              </span>
            )}
          </div>

          {/* Time range tabs */}
          <div className="flex gap-0.5 rounded-lg border border-border/40 bg-background/40 p-0.5 overflow-x-auto">
            {RANGE_TABS.map((tab) => (
              <button
                key={tab.key}
                onClick={() => setRange(tab.key)}
                className={cn(
                  'relative whitespace-nowrap px-3 py-1.5 rounded-md text-xs font-semibold transition-all',
                  range === tab.key
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-card/60',
                )}
              >
                {tab.label}
                {tab.live && isOpen && range === tab.key && (
                  <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {((isTodayTab && intradayBars && intradayBars.length > 1) ||
          (!isTodayTab && (priceHistory?.length ?? 0) > 0)) ? (
          <div ref={chartRef} className="w-full h-[380px]" />
        ) : (
          <div className="flex flex-col h-[380px] items-center justify-center gap-2 text-sm text-muted-foreground p-6 text-center">
            <AlertCircle className="h-6 w-6" />
            {isTodayTab ? (
              <>
                <span className="font-medium text-foreground">Waiting for live snapshots</span>
                <span className="text-xs max-w-md">
                  Mubasher.info live data is collected every 5 minutes during EGX session (Sun–Thu, 10:00–15:30 Cairo).
                  Once the next poll fires, today's line chart appears here. If the market is closed, switch to "Week" to see recent activity.
                </span>
              </>
            ) : (
              <span>No price history available for this range.</span>
            )}
          </div>
        )}
      </GlassCard>

      {/* ── AI freshness banner ──────────────────────────────────────────── */}
      {analysisData?.completedAt && (
        <AiFreshnessBanner
          completedAt={analysisData.completedAt as any}
          sessionOpen={isOpen}
          onRefresh={triggerAnalysis}
        />
      )}

      {/* ── AI Decision Card ─────────────────────────────────────────────── */}
      {analysisData && <AiDecisionCard analysis={analysisData} />}
      {!analysisData && !loadingAnalysis && (
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-purple-400" />
              <span className="text-sm font-semibold">AI Analysis</span>
            </div>
            <button
              onClick={triggerAnalysis}
              className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all"
            >
              <Zap className="h-3.5 w-3.5" />
              Run Analysis
            </button>
          </div>
          <p className="text-sm text-muted-foreground">No AI analysis available yet for {symbol}.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Click "Run Analysis" above to trigger an on-demand analysis.</p>
        </GlassCard>
      )}

      {/* ── What To Do Next (actionable considerations) ─────────────────── */}
      {analysisData && (
        <ConsiderationsPanel
          input={{
            symbol,
            finalLabel:     analysisData.finalLabel as any,
            finalScore:     analysisData.finalScore as any,
            confidenceScore: analysisData.confidenceScore as any,
            riskScore:      analysisData.riskScore as any,
            monitorConditions: (analysisData as any).monitorConditions,
            rsi14:      ind?.rsi14 ?? null,
            ma20:       ind?.ma20 ?? null,
            ma50:       ind?.ma50 ?? null,
            ma200:      ind?.ma200 ?? null,
            support:    ind?.support1 ?? null,
            resistance: ind?.resistance1 ?? null,
            lastPrice:  price,
          }}
        />
      )}

      {/* ── INDICATORS GRID ──────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {/* Technical Score */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Technical Signal
          </div>
          {loadingInd ? (
            <div className="h-12 animate-pulse bg-muted/30 rounded" />
          ) : ind ? (
            <>
              <TechnicalScoreBar score={ind.technical_score} label={ind.signal_label} />
              <div className="mt-4 flex gap-2 flex-wrap">
                <TrendBadge value={ind.trend_short} label="Short" />
                <TrendBadge value={ind.trend_medium} label="Med" />
                <TrendBadge value={ind.trend_long} label="Long" />
              </div>
              {ind.warnings?.length > 0 && (
                <div className="mt-3 text-xs text-amber-400/80">⚠ {ind.warnings.join(' · ')}</div>
              )}
            </>
          ) : <div className="text-sm text-muted-foreground">Not yet calculated</div>}
        </GlassCard>

        {/* RSI */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            RSI (14)
          </div>
          {loadingInd ? (
            <div className="h-12 animate-pulse bg-muted/30 rounded" />
          ) : (
            <>
              <RsiGauge value={ind?.rsi14} />
              {ind?.rsi14 != null && (
                <div className="mt-3 h-2 w-full rounded-full bg-muted/50 relative">
                  <div className="absolute inset-0 rounded-full overflow-hidden flex">
                    <div className="h-full bg-emerald-500/30" style={{ width: '30%' }} />
                    <div className="h-full bg-amber-400/20" style={{ width: '40%' }} />
                    <div className="h-full bg-red-500/30" style={{ width: '30%' }} />
                  </div>
                  <div
                    className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-white border-2 border-background shadow"
                    style={{ left: `${ind.rsi14}%` }}
                  />
                </div>
              )}
              <div className="mt-2 flex justify-between text-[10px] text-muted-foreground">
                <span>Oversold &lt;30</span>
                <span>Overbought &gt;70</span>
              </div>
            </>
          )}
        </GlassCard>

        {/* MACD */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            MACD (12, 26, 9)
          </div>
          {loadingInd ? <div className="h-20 animate-pulse bg-muted/30 rounded" /> : (
            <MacdIndicator
              line={ind?.macd_line ?? null}
              signal={ind?.macd_signal ?? null}
              histogram={ind?.macd_histogram ?? null}
            />
          )}
        </GlassCard>

        {/* Moving Averages */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Moving Averages
          </div>
          {loadingInd || !price ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <div key={i} className="h-7 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : (
            <div>
              <MaRow label="MA 20"  price={price} ma={ind?.ma20  ?? null} />
              <MaRow label="MA 50"  price={price} ma={ind?.ma50  ?? null} />
              <MaRow label="MA 200" price={price} ma={ind?.ma200 ?? null} />
            </div>
          )}
        </GlassCard>

        {/* Bollinger */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Bollinger Bands (20, 2)
          </div>
          {loadingInd ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <div key={i} className="h-7 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : (
            <div>
              <StatRow label="Upper"  value={ind?.bb_upper?.toFixed(2) ?? '—'} />
              <StatRow label="Middle" value={ind?.bb_middle?.toFixed(2) ?? '—'} />
              <StatRow label="Lower"  value={ind?.bb_lower?.toFixed(2) ?? '—'} />
              <StatRow label="Width"  value={ind?.bb_width ? `${(ind.bb_width * 100).toFixed(1)}%` : '—'} />
            </div>
          )}
        </GlassCard>

        {/* ATR + S/R */}
        <GlassCard className="p-5">
          <div className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-4">
            Volatility &amp; Levels
          </div>
          {loadingInd ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => <div key={i} className="h-7 animate-pulse bg-muted/30 rounded" />)}
            </div>
          ) : (
            <div>
              <StatRow label="ATR (14)"   value={ind?.atr14?.toFixed(3) ?? '—'} sub="Avg True Range" />
              <StatRow label="Support"    value={ind?.support1?.toFixed(2) ?? '—'} sub="20-day low" />
              <StatRow label="Resistance" value={ind?.resistance1?.toFixed(2) ?? '—'} sub="20-day high" />
            </div>
          )}
        </GlassCard>
      </div>

      {/* ── Social Intelligence ──────────────────────────────────────────── */}
      {socialHype && (
        <GlassCard className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Users2 className="h-4 w-4 text-blue-400" />
            <span className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider">
              Social Intelligence
            </span>
            {socialHype.rumorRisk && (
              <span className="ml-auto rounded-full bg-red-500/10 text-red-400 border border-red-500/30 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider animate-pulse">
                Rumor Risk
              </span>
            )}
          </div>
          <div className="mb-3">
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Hype Score</span>
              <span className="text-xs font-medium tabular-nums">{(socialHype.hypeScore ?? 0).toFixed(0)}/100</span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted/40 overflow-hidden">
              <div
                className={cn('h-full rounded-full transition-all',
                  (socialHype.hypeScore ?? 0) >= 70 ? 'bg-red-500' :
                  (socialHype.hypeScore ?? 0) >= 45 ? 'bg-amber-400' :
                  'bg-emerald-500')}
                style={{ width: `${Math.min(socialHype.hypeScore ?? 0, 100)}%` }}
              />
            </div>
          </div>
          <StatRow label="Posts (24h)"   value={socialHype.postCount ?? 0} />
          <StatRow label="Net Sentiment" value={
            <span className={cn((socialHype.netSentiment ?? 0) > 0.05 ? 'text-emerald-400' :
                                (socialHype.netSentiment ?? 0) < -0.05 ? 'text-red-400' :
                                'text-muted-foreground')}>
              {(socialHype.netSentiment ?? 0) >= 0 ? '+' : ''}{(socialHype.netSentiment ?? 0).toFixed(2)}
            </span>
          } />
          <StatRow label="Signal" value={
            <span className={cn('text-xs font-medium px-2 py-0.5 rounded-full',
              socialHype.signalLabel === 'Rumor Risk' ? 'bg-red-500/10 text-red-400' :
              socialHype.signalLabel === 'Hype Detected' ? 'bg-orange-500/10 text-orange-400' :
              socialHype.signalLabel === 'Needs Official Confirmation' ? 'bg-amber-400/10 text-amber-400' :
              'bg-emerald-500/10 text-emerald-400',
            )}>
              {socialHype.signalLabel ?? 'Normal'}
            </span>
          } />
          <p className="mt-3 text-[10px] text-muted-foreground/50">
            Social signals are supplementary. Official disclosures take priority.
          </p>
        </GlassCard>
      )}

      {/* ── Disclaimer ───────────────────────────────────────────────────── */}
      <div className="rounded-xl border border-amber-400/20 bg-amber-400/5 px-4 py-3 text-xs text-amber-400/80 flex items-start gap-2">
        <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        <span>{AI_DISCLAIMER}</span>
      </div>
    </div>
  );
}
