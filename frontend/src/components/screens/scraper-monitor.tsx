'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, RotateCcw, ChevronDown, ChevronUp, Clock } from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { JobStatusChip } from '@/components/shared/job-status-chip';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function relTime(ts: string | null | undefined): string {
  if (!ts) return '—';
  const diff = Date.now() - new Date(ts).getTime();
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function statusToJob(status: string): string {
  if (status === 'ok' || status === 'healthy') return 'success';
  if (status === 'error' || status === 'failed') return 'failed';
  return 'scheduled';
}

// ─── Trust score bar ───────────────────────────────────────────────────────────
function TrustBar({ score }: { score?: number }) {
  if (score == null) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.max(0, Math.min(100, score * 100));
  const color = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2 min-w-[80px]">
      <div className="flex-1 h-1.5 rounded-full bg-muted/30">
        <div className={cn('h-full rounded-full', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-muted-foreground w-7 text-right">{(score).toFixed(1)}</span>
    </div>
  );
}

// ─── Source History (inline expand) ───────────────────────────────────────────
function SourceHistoryPanel({ name, open }: { name: string; open: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ['source-history', name],
    queryFn: () => api.operations.sourceHistory(name),
    enabled: open,
    staleTime: 60_000,
  });

  if (!open) return null;

  return (
    <div className="px-4 pb-4 pt-2 border-t border-border/20 bg-black/10">
      {isLoading ? (
        <div className="space-y-1.5">
          {[...Array(5)].map((_, i) => (
            <div key={i} className="h-6 rounded animate-pulse bg-muted/30" />
          ))}
        </div>
      ) : !data?.length ? (
        <p className="text-xs text-muted-foreground py-2">No history records available.</p>
      ) : (
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border/30">
              <th className="text-left py-1.5 text-muted-foreground font-medium">Checked At</th>
              <th className="text-left py-1.5 text-muted-foreground font-medium">Status</th>
              <th className="text-left py-1.5 text-muted-foreground font-medium">Response Time</th>
              <th className="text-left py-1.5 text-muted-foreground font-medium">Error</th>
            </tr>
          </thead>
          <tbody>
            {data.map((h, i) => (
              <tr key={i} className="border-b border-border/10">
                <td className="py-1.5 text-muted-foreground">{new Date(h.checkedAt).toLocaleString()}</td>
                <td className="py-1.5">
                  <JobStatusChip status={statusToJob(h.status)} />
                </td>
                <td className="py-1.5 text-muted-foreground">
                  {h.responseTimeMs != null ? `${h.responseTimeMs}ms` : '—'}
                </td>
                <td className="py-1.5 text-red-400/70 max-w-[180px] truncate" title={h.errorMessage ?? ''}>
                  {h.errorMessage ? h.errorMessage.slice(0, 60) + (h.errorMessage.length > 60 ? '…' : '') : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

// ─── Source row ────────────────────────────────────────────────────────────────
function SourceRow({ src }: { src: {
  id: string;
  sourceName: string;
  sourceType: string;
  status: string;
  lastSuccess?: string;
  lastFailure?: string;
  consecutiveFailures: number;
  trustScore?: number;
  responseTimeMs?: number;
} }) {
  const [expanded, setExpanded] = React.useState(false);
  const isCritical = (src.consecutiveFailures ?? 0) > 2;

  return (
    <div className={cn('border-b border-border/20 last:border-0', isCritical && 'bg-red-500/5')}>
      <div className="flex items-center gap-4 px-4 py-3">
        {/* Status dot */}
        <span className={cn(
          'h-2 w-2 rounded-full shrink-0',
          src.status === 'ok' || src.status === 'healthy' ? 'bg-emerald-400' :
          src.status === 'error' || src.status === 'failed' ? 'bg-red-400' : 'bg-amber-400'
        )} />

        {/* Name + type */}
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground truncate">{src.sourceName}</p>
          <p className="text-xs text-muted-foreground capitalize">{src.sourceType.replace(/_/g, ' ')}</p>
        </div>

        {/* Status chip */}
        <JobStatusChip status={statusToJob(src.status)} />

        {/* Last success */}
        <div className="hidden sm:block text-xs text-center w-24">
          <p className="text-muted-foreground">Last ok</p>
          <p className="text-emerald-400">{relTime(src.lastSuccess)}</p>
        </div>

        {/* Last failure */}
        <div className="hidden md:block text-xs text-center w-24">
          <p className="text-muted-foreground">Last fail</p>
          <p className={cn(src.lastFailure ? 'text-red-400' : 'text-muted-foreground/40')}>
            {relTime(src.lastFailure)}
          </p>
        </div>

        {/* Consecutive failures */}
        <div className="hidden md:block text-xs text-center w-16">
          <p className="text-muted-foreground">Fails</p>
          <p className={cn((src.consecutiveFailures ?? 0) > 0 ? 'text-red-400 font-semibold' : 'text-muted-foreground/40')}>
            {src.consecutiveFailures ?? 0}
          </p>
        </div>

        {/* Trust score */}
        <div className="hidden lg:block w-28">
          <p className="text-xs text-muted-foreground mb-1">Trust</p>
          <TrustBar score={src.trustScore} />
        </div>

        {/* Response time */}
        <div className="hidden lg:flex items-center gap-1 text-xs text-muted-foreground w-20 justify-end">
          <Clock className="h-3 w-3" />
          {src.responseTimeMs != null ? `${src.responseTimeMs}ms` : '—'}
        </div>

        {/* Expand toggle */}
        <button
          onClick={() => setExpanded((v) => !v)}
          className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors shrink-0"
        >
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          <span className="hidden sm:inline">{expanded ? 'Hide' : 'History'}</span>
        </button>
      </div>

      <SourceHistoryPanel name={src.sourceName} open={expanded} />
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
const SOURCE_TYPES = [
  { key: 'market_data', label: 'Market Data' },
  { key: 'news',        label: 'News' },
  { key: 'disclosure',  label: 'Disclosures' },
  { key: 'social',      label: 'Social' },
];

export default function ScraperMonitor() {
  const { data: sources, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['scraper-sources'],
    queryFn: api.operations.sourceHealth,
    refetchInterval: 30_000,
  });

  // Group sources by type
  const grouped = React.useMemo(() => {
    if (!sources) return {};
    return sources.reduce<Record<string, typeof sources>>((acc, src) => {
      const t = src.sourceType ?? 'other';
      if (!acc[t]) acc[t] = [];
      acc[t].push(src);
      return acc;
    }, {});
  }, [sources]);

  // Collect all type keys including any not in SOURCE_TYPES
  const allTypes = React.useMemo(() => {
    const known = SOURCE_TYPES.map((t) => t.key);
    const extra = Object.keys(grouped).filter((k) => !known.includes(k));
    return [
      ...SOURCE_TYPES.filter((t) => grouped[t.key]?.length),
      ...extra.map((k) => ({ key: k, label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) })),
    ];
  }, [grouped]);

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Scraper Monitor"
        subtitle="Data source health grouped by type with history"
        icon={<Activity className="h-5 w-5" />}
        actions={
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card transition-all"
          >
            <RotateCcw className={cn('h-3.5 w-3.5', isFetching && 'animate-spin')} />
            Refresh
          </button>
        }
      />

      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="h-40 rounded-2xl animate-pulse bg-muted/30" />
          ))}
        </div>
      ) : !sources?.length ? (
        <GlassCard className="p-14 text-center">
          <Activity className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No sources registered yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Sources are registered when scrapers first run.</p>
        </GlassCard>
      ) : (
        allTypes.map(({ key, label }) => {
          const group = grouped[key] ?? [];
          const healthyCount = group.filter((s) => s.status === 'ok' || s.status === 'healthy').length;
          const criticalCount = group.filter((s) => (s.consecutiveFailures ?? 0) > 2).length;

          return (
            <GlassCard key={key}>
              {/* Group header */}
              <div className="flex items-center justify-between p-4 border-b border-border/50">
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-primary" />
                  <p className="text-sm font-semibold text-foreground">{label}</p>
                  <span className="text-xs text-muted-foreground">({group.length})</span>
                </div>
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-emerald-400">{healthyCount} healthy</span>
                  {criticalCount > 0 && (
                    <span className="text-red-400">{criticalCount} critical</span>
                  )}
                </div>
              </div>

              {/* Source rows */}
              <div>
                {group.map((src) => (
                  <SourceRow key={src.id} src={src} />
                ))}
              </div>
            </GlassCard>
          );
        })
      )}
    </div>
  );
}
