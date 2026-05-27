'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  TrendingUp, TrendingDown, Minus, Activity, Search,
  Radio, Clock, Flame, Snowflake, Sparkles, BarChart3,
  Zap, Award, AlertTriangle, ArrowUp, ArrowDown,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { SymbolTooltip, SymbolTooltipProvider } from '@/components/shared/symbol-tooltip';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

type Filter = 'all' | 'egx30' | 'egx70' | 'egx100' | 'watchlist';
const FILTERS: { key: Filter; label: string }[] = [
  { key: 'egx30',     label: 'EGX 30'   },
  { key: 'egx70',     label: 'EGX 70'   },
  { key: 'egx100',    label: 'EGX 100'  },
  { key: 'all',       label: 'All'      },
  { key: 'watchlist', label: 'Watchlist'},
];

function fmtPct(v: number | null | undefined, decimals = 2): string {
  if (v == null) return '—';
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toFixed(decimals)}%`;
}
function fmtPrice(v: number | null | undefined): string {
  if (v == null) return '—';
  return v.toFixed(v < 10 ? 3 : 2);
}
function fmtVolume(v: string | null | undefined): string {
  if (v == null) return '—';
  const n = Number(v);
  if (n >= 1e9) return (n / 1e9).toFixed(2) + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(2) + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(1) + 'K';
  return String(n);
}

function ChangePill({ pct, large = false }: { pct: number | null | undefined; large?: boolean }) {
  if (pct == null) return <span className="text-muted-foreground text-xs">—</span>;
  const up = pct > 0;
  const flat = pct === 0;
  const Icon = flat ? Minus : up ? ArrowUp : ArrowDown;
  return (
    <span className={cn(
      'inline-flex items-center gap-0.5 tabular-nums font-semibold',
      large ? 'text-sm' : 'text-xs',
      up ? 'text-emerald-400' : flat ? 'text-muted-foreground' : 'text-red-400',
    )}>
      <Icon className={cn(large ? 'h-3.5 w-3.5' : 'h-3 w-3')} />
      {fmtPct(pct)}
    </span>
  );
}

function fmtSecs(s: number): string {
  if (s <= 0) return '00:00';
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

// ──── Index mini-chart (top of dashboard) ─────────────────────────────────────
function IndexMiniChart({ indexCode }: { indexCode: string }) {
  const { data: bars } = useQuery({
    queryKey: ['index-history', indexCode],
    queryFn: () => api.market.indexHistory(indexCode, 30),
    refetchInterval: 60_000,
  });
  const { data: indices } = useQuery({
    queryKey: ['market-indices'],
    queryFn: api.market.indices,
    refetchInterval: 30_000,
  });

  const current = indices?.find((i) => i.indexCode === indexCode);
  const up = (current?.changePct ?? 0) >= 0;
  const stroke = up ? '#10b981' : '#ef4444';
  const fill = up ? 'rgba(16,185,129,0.15)' : 'rgba(239,68,68,0.15)';

  // Build SVG path
  const values = (bars ?? []).map((b) => b.lastValue);
  let path = '';
  let area = '';
  if (values.length >= 2) {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const W = 280, H = 60;
    const points = values.map((v, i) => {
      const x = (i / (values.length - 1)) * W;
      const y = H - ((v - min) / range) * H;
      return [x, y];
    });
    path = points.map((p, i) => (i === 0 ? `M ${p[0]} ${p[1]}` : `L ${p[0]} ${p[1]}`)).join(' ');
    area = `${path} L ${W} ${H} L 0 ${H} Z`;
  }

  return (
    <GlassCard className="p-4 flex flex-col gap-2">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs text-muted-foreground font-medium">{indexCode}</p>
          <p className="text-xl font-bold tabular-nums">
            {current?.lastValue?.toLocaleString('en-EG', { maximumFractionDigits: 2 }) ?? '—'}
          </p>
        </div>
        <ChangePill pct={current?.changePct} large />
      </div>
      <svg viewBox="0 0 280 60" className="w-full h-12" preserveAspectRatio="none">
        {area && <path d={area} fill={fill} stroke="none" />}
        {path && <path d={path} fill="none" stroke={stroke} strokeWidth="1.5" />}
      </svg>
    </GlassCard>
  );
}

// ──── Heartbeat banner ────────────────────────────────────────────────────────
function HeartbeatBanner() {
  const { data: hb } = useQuery({
    queryKey: ['market-heartbeat'],
    queryFn: api.market.heartbeat,
    refetchInterval: 5_000,
  });
  const [tick, setTick] = React.useState(0);
  React.useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);

  if (!hb) return <GlassCard className="p-4"><div className="h-10 shimmer rounded-lg" /></GlassCard>;
  const localSecs = (hb.sessionStatus === 'open' ? hb.secondsToClose : hb.secondsToOpen) - tick;
  const isOpen = hb.sessionStatus === 'open';
  const isPreOpen = hb.sessionStatus === 'pre_open';

  return (
    <div className={cn(
      'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5',
      isOpen ? 'border-emerald-500/30 bg-emerald-500/5'
        : isPreOpen ? 'border-amber-500/30 bg-amber-500/5'
        : 'border-border bg-card/40',
    )}>
      <div className="flex items-center gap-3">
        <div className={cn(
          'relative flex h-7 w-7 items-center justify-center rounded-full',
          isOpen ? 'bg-emerald-500/15' : isPreOpen ? 'bg-amber-500/15' : 'bg-muted/40',
        )}>
          <Radio className={cn('h-3.5 w-3.5',
            isOpen ? 'text-emerald-400' : isPreOpen ? 'text-amber-400' : 'text-muted-foreground')} />
          {isOpen && <span className="absolute inset-0 rounded-full animate-ping bg-emerald-500/20" />}
        </div>
        <span className={cn('text-sm font-semibold',
          isOpen ? 'text-emerald-400' : isPreOpen ? 'text-amber-400' : 'text-foreground')}>
          {isOpen ? 'EGX OPEN — LIVE' : isPreOpen ? 'PRE-OPEN' : 'CLOSED'}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs">
        <span><span className="text-muted-foreground">{isOpen ? 'Closes in' : 'Opens in'}</span> <span className="font-semibold tabular-nums">{fmtSecs(Math.max(0, localSecs))}</span></span>
        <span><span className="text-muted-foreground">Cairo</span> <span className="font-semibold tabular-nums">{new Date(hb.cairoTime).toUTCString().slice(17, 25)}</span></span>
        <span><span className="text-muted-foreground">Last bar</span> <span className="font-semibold tabular-nums">{hb.latestPriceSessionDate?.slice(0, 10) ?? '—'}</span></span>
      </div>
    </div>
  );
}

// ──── Breadth gauges ──────────────────────────────────────────────────────────
function BreadthGauge({
  label, leftLabel, leftValue, rightLabel, rightValue, leftColor = 'bg-emerald-500', rightColor = 'bg-red-500',
}: {
  label: string;
  leftLabel: string;
  leftValue: number;
  rightLabel: string;
  rightValue: number;
  leftColor?: string;
  rightColor?: string;
}) {
  const total = leftValue + rightValue || 1;
  const leftPct = Math.round((leftValue / total) * 100);
  return (
    <GlassCard className="p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium mb-1.5">{label}</p>
      <div className="flex justify-between text-xs font-semibold mb-1">
        <span className="text-emerald-400">{leftLabel}</span>
        <span className="text-red-400">{rightLabel}</span>
      </div>
      <div className="flex justify-between text-xs text-foreground tabular-nums mb-1.5">
        <span>{leftValue.toLocaleString()} <span className="text-muted-foreground">({leftPct}%)</span></span>
        <span><span className="text-muted-foreground">({100 - leftPct}%)</span> {rightValue.toLocaleString()}</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted/40 overflow-hidden flex">
        <div className={cn('h-full', leftColor)} style={{ width: `${leftPct}%` }} />
        <div className={cn('h-full', rightColor)} style={{ width: `${100 - leftPct}%` }} />
      </div>
    </GlassCard>
  );
}

function BreadthRow() {
  const { data: b } = useQuery({
    queryKey: ['market-breadth'],
    queryFn: api.market.breadth,
    refetchInterval: 15_000,
  });
  if (!b) return null;
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
      <BreadthGauge label="Advancing / Declining" leftLabel="Up" leftValue={b.advancing} rightLabel="Down" rightValue={b.declining} />
      <BreadthGauge label="52-Week High / Low"    leftLabel="New Hi" leftValue={b.newHigh} rightLabel="New Lo" rightValue={b.newLow} />
      <BreadthGauge label="Above / Below SMA50"   leftLabel="Above"  leftValue={b.aboveMa50} rightLabel="Below" rightValue={b.belowMa50} />
      <BreadthGauge label="Above / Below SMA200"  leftLabel="Above"  leftValue={b.aboveMa200} rightLabel="Below" rightValue={b.belowMa200} />
      <BreadthGauge label="Bull / Bear"           leftLabel="Bull"   leftValue={b.bullPct}  rightLabel="Bear" rightValue={b.bearPct} />
    </div>
  );
}

// ──── Movers list ─────────────────────────────────────────────────────────────
const MOVER_LISTS: { type: string; label: string; icon: React.ComponentType<any>; color: string }[] = [
  { type: 'gainers',        label: 'Top Gainers',     icon: Flame,          color: 'text-emerald-400' },
  { type: 'losers',         label: 'Top Losers',      icon: Snowflake,      color: 'text-red-400'     },
  { type: 'new_high',       label: 'New 52w High',    icon: TrendingUp,     color: 'text-emerald-400' },
  { type: 'new_low',        label: 'New 52w Low',     icon: TrendingDown,   color: 'text-red-400'     },
  { type: 'overbought',     label: 'Overbought (RSI≥70)', icon: AlertTriangle, color: 'text-amber-400'  },
  { type: 'oversold',       label: 'Oversold (RSI≤30)',   icon: Sparkles,    color: 'text-blue-400'    },
  { type: 'unusual_volume', label: 'Unusual Volume',  icon: BarChart3,      color: 'text-purple-400'  },
  { type: 'most_volatile',  label: 'Most Volatile',   icon: Zap,            color: 'text-orange-400'  },
  { type: 'most_active',    label: 'Most Active',     icon: Award,          color: 'text-cyan-400'    },
] as const;

function MoversList({ type, label, icon: Icon, color }: typeof MOVER_LISTS[number]) {
  const { data: rows, isLoading } = useQuery({
    queryKey: ['movers', type],
    queryFn: () => api.market.movers(type as any, 8),
    refetchInterval: 20_000,
  });
  return (
    <GlassCard className="overflow-hidden">
      <div className="flex items-center justify-between px-3 py-2 border-b border-border/40">
        <div className="flex items-center gap-2">
          <Icon className={cn('h-3.5 w-3.5', color)} />
          <span className="text-xs font-semibold uppercase tracking-wider text-foreground">{label}</span>
        </div>
        <span className="text-[10px] text-muted-foreground">{rows?.length ?? 0}</span>
      </div>
      {isLoading ? (
        <div className="p-3 space-y-1.5">
          {[...Array(5)].map((_, i) => <div key={i} className="h-6 shimmer rounded" />)}
        </div>
      ) : rows && rows.length > 0 ? (
        <div className="divide-y divide-border/30">
          {rows.map((r) => {
            const extra =
              type === 'overbought' || type === 'oversold' ? `RSI ${r.rsi14?.toFixed(0) ?? '—'}` :
              type === 'unusual_volume' ? `${r.volumeRatio?.toFixed(1) ?? '—'}×` :
              type === 'most_volatile' ? `${r.atrPct?.toFixed(1) ?? '—'}%` :
              type === 'most_active' ? fmtVolume(r.volume) :
              '';
            const tipExtra = (
              <span>
                Last <span className="text-foreground font-medium">{fmtPrice(r.close)}</span>
                {r.changePct != null && <> · {fmtPct(r.changePct)}</>}
                {r.volume && <> · vol {fmtVolume(r.volume)}</>}
              </span>
            );
            return (
              <SymbolTooltip
                key={r.symbol}
                symbol={r.symbol}
                nameEn={r.companyNameEn}
                nameAr={r.companyNameAr}
                extra={tipExtra}
                side="right"
                align="start"
              >
                <Link
                  href={`/stocks/${r.symbol}`}
                  className={cn(
                    'group relative grid grid-cols-[1fr_auto_auto] items-center gap-2 px-3 py-1.5 text-xs',
                    'transition-all duration-150',
                    // Strong, distinct hover state: subtle bg + left border accent
                    'hover:bg-primary/[0.07] hover:pl-4',
                    'before:absolute before:left-0 before:top-0 before:bottom-0 before:w-0.5',
                    'before:bg-primary before:opacity-0 hover:before:opacity-100 before:transition-opacity',
                  )}
                >
                  <span className="font-mono font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                    {r.symbol}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{fmtPrice(r.close)}</span>
                  <span className="text-right min-w-[55px]">
                    {extra ? (
                      <span className="text-muted-foreground tabular-nums">{extra}</span>
                    ) : (
                      <ChangePill pct={r.changePct} />
                    )}
                  </span>
                </Link>
              </SymbolTooltip>
            );
          })}
        </div>
      ) : (
        <div className="p-4 text-center text-[11px] text-muted-foreground">No data</div>
      )}
    </GlassCard>
  );
}

// ──── Sector heatmap ──────────────────────────────────────────────────────────
function SectorHeatmap() {
  const { data: sectors } = useQuery({
    queryKey: ['market-heatmap'],
    queryFn: api.market.heatmap,
    refetchInterval: 30_000,
  });
  if (!sectors) return null;

  function stockColor(pct: number | null | undefined): string {
    if (pct == null) return 'bg-muted/40 text-muted-foreground border-border/30';
    if (pct >= 4)    return 'bg-emerald-600/80 text-white border-emerald-500';
    if (pct >= 2)    return 'bg-emerald-500/70 text-white border-emerald-500';
    if (pct >= 0.5)  return 'bg-emerald-500/40 text-emerald-50 border-emerald-500/60';
    if (pct > 0)     return 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40';
    if (pct === 0)   return 'bg-muted/40 text-muted-foreground border-border/30';
    if (pct > -0.5)  return 'bg-red-500/20 text-red-200 border-red-500/40';
    if (pct > -2)    return 'bg-red-500/40 text-red-50 border-red-500/60';
    if (pct > -4)    return 'bg-red-500/70 text-white border-red-500';
    return 'bg-red-600/80 text-white border-red-500';
  }

  return (
    <GlassCard className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <BarChart3 className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold uppercase tracking-wider text-foreground">Sector Heatmap</span>
        <span className="text-[10px] text-muted-foreground">color = % change today</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
        {sectors.map((sec) => (
          <div key={sec.sectorCode} className="rounded-lg border border-border/40 bg-card/40 p-2">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-semibold text-foreground truncate">{sec.sectorName}</span>
              <ChangePill pct={sec.avgChangePct} />
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-1">
              {sec.stocks.slice(0, 12).map((s) => (
                <SymbolTooltip
                  key={s.symbol}
                  symbol={s.symbol}
                  nameEn={s.companyNameEn}
                  nameAr={s.companyNameAr}
                  sector={sec.sectorName}
                  extra={
                    <span>
                      Last <span className="text-foreground font-medium">{fmtPrice(s.close)}</span>
                      {s.changePct != null && <> · {fmtPct(s.changePct)}</>}
                      {s.volume && <> · vol {fmtVolume(s.volume)}</>}
                    </span>
                  }
                >
                <Link
                  href={`/stocks/${s.symbol}`}
                  className={cn(
                    'rounded border px-1.5 py-1 text-[9px] font-mono font-semibold text-center truncate',
                    'transition-all duration-150',
                    'hover:scale-110 hover:z-10 hover:ring-2 hover:ring-primary hover:shadow-lg hover:shadow-primary/30',
                    'relative',
                    stockColor(s.changePct),
                  )}
                >
                  {s.symbol}
                </Link>
                </SymbolTooltip>
              ))}
            </div>
          </div>
        ))}
      </div>
    </GlassCard>
  );
}

// ──── Main dashboard ──────────────────────────────────────────────────────────
export function MarketDashboard() {
  const [filter, setFilter] = React.useState<Filter>('egx30');
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 400);
    return () => clearTimeout(t);
  }, [search]);

  const { data: securities, isLoading: secLoading } = useQuery({
    queryKey: ['market-securities', filter, debouncedSearch],
    queryFn: () => api.market.securities({ filter, search: debouncedSearch || undefined }),
    refetchInterval: 15_000,
  });

  return (
    <SymbolTooltipProvider>
    <div className="space-y-4 animate-fade-in">
      <PageHeader
        title="Market Dashboard"
        subtitle="Egyptian Exchange — live trading intelligence"
        icon={<TrendingUp className="h-5 w-5" />}
      />

      <HeartbeatBanner />

      {/* Index mini-charts */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <IndexMiniChart indexCode="EGX30" />
        <IndexMiniChart indexCode="EGX70" />
        <IndexMiniChart indexCode="EGX100" />
      </div>

      {/* Breadth gauges */}
      <BreadthRow />

      {/* Movers grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {MOVER_LISTS.map((m) => <MoversList key={m.type} {...m} />)}
      </div>

      {/* Sector heatmap */}
      <SectorHeatmap />

      {/* Universe filter + table */}
      <GlassCard className="p-2">
        <div className="flex flex-wrap gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                'px-3 py-1.5 rounded-lg text-xs font-medium transition-all',
                filter === f.key
                  ? 'bg-primary/15 text-primary border border-primary/40'
                  : 'text-muted-foreground hover:text-foreground hover:bg-card/40 border border-transparent',
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </GlassCard>

      <GlassCard>
        <div className="flex flex-wrap items-center justify-between gap-2 p-3 border-b border-border/50">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">{FILTERS.find((f) => f.key === filter)?.label}</span>
            {securities && <span className="text-xs text-muted-foreground">({securities.length})</span>}
            {securities && securities.some((s) => s.lastPriceEgp == null) && (
              <span
                className="ml-1 inline-flex items-center gap-1 rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-400"
                title="Symbols without live price are missing from Yahoo Finance. Add a TWELVE_DATA_API_KEY in .env to enable full EGX coverage (see start_up.md)."
              >
                <AlertTriangle className="h-3 w-3" />
                {securities.filter((s) => s.lastPriceEgp == null).length} need extra feed
              </span>
            )}
          </div>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or name…"
              className="pl-8 pr-3 py-1.5 text-xs rounded-lg border border-border/60 bg-background/50 w-52"
            />
          </div>
        </div>

        {secLoading ? (
          <div className="space-y-1.5 p-3">
            {[...Array(10)].map((_, i) => <div key={i} className="h-9 rounded shimmer" />)}
          </div>
        ) : securities?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border/40">
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Symbol</th>
                  <th className="text-left px-3 py-2 font-medium text-muted-foreground">Company</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground">Last</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground">Change</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground hidden sm:table-cell">Volume</th>
                  <th className="text-right px-3 py-2 font-medium text-muted-foreground hidden md:table-cell">Updated</th>
                </tr>
              </thead>
              <tbody>
                {securities.map((sec) => {
                  const hasPrice = sec.lastPriceEgp != null;
                  return (
                    <tr
                      key={sec.id}
                      className={cn(
                        'border-b border-border/20 transition-colors group',
                        'hover:bg-primary/[0.06] hover:border-l-2 hover:border-l-primary',
                        !hasPrice && 'opacity-60',
                      )}
                    >
                      <td className="px-3 py-1.5">
                        <SymbolTooltip
                          symbol={sec.symbol}
                          nameEn={sec.companyNameEn}
                          nameAr={sec.companyNameAr}
                          sector={sec.sector?.nameEn}
                          extra={
                            <span>
                              Last <span className="text-foreground font-medium">{fmtPrice(sec.lastPriceEgp)}</span>
                              {sec.lastChangePct != null && <> · {fmtPct(sec.lastChangePct)}</>}
                              {sec.lastVolume && <> · vol {fmtVolume(sec.lastVolume)}</>}
                            </span>
                          }
                        >
                          <Link href={`/stocks/${sec.symbol}`} className="font-mono font-semibold text-primary hover:underline inline-flex items-center gap-1.5">
                            {sec.symbol}
                            {sec.isEgx30 && <span className="text-[8px] font-medium px-1 py-0.5 rounded bg-primary/15 text-primary">30</span>}
                          </Link>
                        </SymbolTooltip>
                      </td>
                      <td className="px-3 py-1.5">
                        <Link href={`/stocks/${sec.symbol}`} className="text-foreground truncate max-w-[200px] inline-block">
                          {sec.companyNameEn}
                        </Link>
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono tabular-nums">
                        {hasPrice
                          ? fmtPrice(sec.lastPriceEgp)
                          : <span className="text-[10px] uppercase tracking-wide text-amber-500/70 font-medium">no feed</span>}
                      </td>
                      <td className="px-3 py-1.5 text-right">
                        <ChangePill pct={sec.lastChangePct} />
                      </td>
                      <td className="px-3 py-1.5 text-right tabular-nums text-muted-foreground hidden sm:table-cell">
                        {fmtVolume(sec.lastVolume)}
                      </td>
                      <td className="px-3 py-1.5 text-right text-muted-foreground hidden md:table-cell">
                        {sec.lastUpdatedAt ? new Date(sec.lastUpdatedAt).toLocaleString('en-EG', { timeStyle: 'short', dateStyle: 'short' }) : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-8 text-center text-xs text-muted-foreground">
            {filter === 'watchlist' ? 'Your watchlist is empty.' : 'No securities for this filter.'}
          </div>
        )}
      </GlassCard>

      <p className="text-[10px] text-muted-foreground/60 text-center pt-2">
        Decision-support analysis only, not financial advice. All investments involve risk.
      </p>
    </div>
    </SymbolTooltipProvider>
  );
}
