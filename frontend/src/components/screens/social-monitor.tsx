'use client';

import * as React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Radio, RefreshCw, AlertTriangle, TrendingUp, MessageCircle,
  Zap, CheckCircle2, Clock, Filter,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { TrustScoreBar } from '@/components/shared/trust-score-bar';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// ─── Signal label chip ───────────────────────────────────────────────────────

function SignalChip({ label }: { label: string }) {
  const cfg: Record<string, string> = {
    'Rumor Risk':                    'bg-red-500/15 border-red-500/30 text-red-400',
    'Hype Detected':                 'bg-orange-500/15 border-orange-500/30 text-orange-400',
    'Needs Official Confirmation':   'bg-yellow-500/15 border-yellow-500/30 text-yellow-400',
    'Normal':                        'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
  };
  const cls = cfg[label] ?? 'bg-muted/30 border-border/50 text-muted-foreground';
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium', cls)}>
      {label}
    </span>
  );
}

// ─── Hype score coloured bar ──────────────────────────────────────────────────

function HypeBar({ score }: { score: number }) {
  const clamped = Math.min(100, Math.max(0, score));
  const color =
    clamped >= 70 ? 'bg-red-500' :
    clamped >= 40 ? 'bg-amber-500' :
    'bg-emerald-500';
  return (
    <div className="flex items-center gap-2">
      <div className="h-1.5 w-24 rounded-full bg-muted/50 overflow-hidden">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${clamped}%` }} />
      </div>
      <span className={cn('text-xs font-semibold tabular-nums', clamped >= 70 ? 'text-red-400' : clamped >= 40 ? 'text-amber-400' : 'text-emerald-400')}>
        {clamped.toFixed(0)}
      </span>
    </div>
  );
}

// ─── Avg hype score colouring ─────────────────────────────────────────────────

function avgHypeColor(score: number): string {
  if (score >= 70) return 'text-red-400';
  if (score >= 40) return 'text-amber-400';
  return 'text-emerald-400';
}

// ─── Skeleton rows helper ─────────────────────────────────────────────────────

function SkeletonRows({ n = 5, cols = 1 }: { n?: number; cols?: number }) {
  return (
    <div className="space-y-2 p-4">
      {[...Array(n)].map((_, i) => (
        <div key={i} className={cn('h-10 rounded-lg bg-muted/40 animate-pulse', cols > 1 && 'w-full')} />
      ))}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function SocialMonitor() {
  const { data: stats, isLoading: statsLoading, refetch: refetchStats } = useQuery({
    queryKey: ['social-stats'],
    queryFn: api.social.stats,
    refetchInterval: 60_000,
  });

  const { data: topHype, isLoading: topLoading, refetch: refetchTop } = useQuery({
    queryKey: ['social-top-hype'],
    queryFn: () => api.social.topHype(),
    refetchInterval: 60_000,
  });

  const { data: sources, isLoading: sourcesLoading } = useQuery({
    queryKey: ['social-sources'],
    queryFn: api.social.sources,
    refetchInterval: 300_000,
    staleTime: 300_000,
  });

  function handleRefresh() {
    void refetchStats();
    void refetchTop();
  }

  const avgScore = stats?.avgHypeScore ?? 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Social Monitor"
        subtitle="Social signal intelligence — awareness and hype detection"
        icon={<Radio className="h-5 w-5" />}
        actions={
          <button
            onClick={handleRefresh}
            className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {/* ── Stats row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {/* Total Sources */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Total Sources</p>
            <Radio className="h-4 w-4 text-primary" />
          </div>
          {statsLoading ? (
            <div className="h-6 w-16 rounded bg-muted/40 animate-pulse" />
          ) : (
            <p className="text-xl font-bold text-foreground">{stats?.totalSources?.toLocaleString() ?? '—'}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">enabled sources</p>
        </GlassCard>

        {/* Posts Last 24h */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Posts Last 24h</p>
            <MessageCircle className="h-4 w-4 text-blue-400" />
          </div>
          {statsLoading ? (
            <div className="h-6 w-16 rounded bg-muted/40 animate-pulse" />
          ) : (
            <p className="text-xl font-bold text-foreground">{stats?.posts24h?.toLocaleString() ?? '—'}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">collected posts</p>
        </GlassCard>

        {/* Rumor Risk Symbols */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Rumor Risk</p>
            <AlertTriangle className="h-4 w-4 text-red-400" />
          </div>
          {statsLoading ? (
            <div className="h-6 w-16 rounded bg-muted/40 animate-pulse" />
          ) : (
            <p className="text-xl font-bold text-foreground">{stats?.rumorRiskCount?.toLocaleString() ?? '—'}</p>
          )}
          <p className="text-xs text-muted-foreground mt-1">symbols flagged today</p>
        </GlassCard>

        {/* Average Hype Score */}
        <GlassCard className="p-4">
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs text-muted-foreground uppercase tracking-wide">Avg Hype Score</p>
            <Zap className="h-4 w-4 text-amber-400" />
          </div>
          {statsLoading ? (
            <div className="h-6 w-16 rounded bg-muted/40 animate-pulse" />
          ) : (
            <p className={cn('text-xl font-bold', avgHypeColor(avgScore))}>
              {stats?.avgHypeScore != null ? stats.avgHypeScore.toFixed(1) : '—'}
            </p>
          )}
          <p className="text-xs text-muted-foreground mt-1">across tracked symbols</p>
        </GlassCard>
      </div>

      {/* ── Top Hype Symbols table ── */}
      <GlassCard>
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Top Hype Symbols</p>
            {topHype && (
              <span className="text-xs text-muted-foreground">
                ({topHype.length} symbols)
              </span>
            )}
          </div>
        </div>

        {topLoading ? (
          <SkeletonRows n={6} />
        ) : topHype && topHype.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Symbol</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Hype Score</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Posts</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Sentiment</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Signal</th>
                  <th className="text-center px-4 py-2.5 text-xs font-medium text-muted-foreground hidden sm:table-cell">Rumor</th>
                </tr>
              </thead>
              <tbody>
                {topHype.slice(0, 10).map((row) => (
                  <tr
                    key={row.symbol}
                    className="border-b border-border/30 hover:bg-white/[0.02] transition-colors"
                  >
                    <td className="px-4 py-3">
                      <Link
                        href={`/stocks/${row.symbol}`}
                        className="font-mono text-sm font-semibold text-primary hover:underline"
                      >
                        {row.symbol}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <HypeBar score={row.hypeScore} />
                    </td>
                    <td className="px-4 py-3 text-right hidden sm:table-cell">
                      <span className="text-xs font-medium text-foreground tabular-nums">
                        {row.postCount?.toLocaleString() ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right hidden md:table-cell">
                      {row.netSentiment != null ? (
                        <span className={cn(
                          'text-xs font-semibold tabular-nums',
                          row.netSentiment > 0
                            ? 'text-emerald-400'
                            : row.netSentiment < 0
                            ? 'text-red-400'
                            : 'text-muted-foreground',
                        )}>
                          {row.netSentiment > 0 ? '+' : ''}{row.netSentiment.toFixed(0)}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <SignalChip label={row.signalLabel ?? 'Normal'} />
                    </td>
                    <td className="px-4 py-3 text-center hidden sm:table-cell">
                      {row.rumorRisk ? (
                        <AlertTriangle className="h-4 w-4 text-red-400 mx-auto" aria-label="Rumor risk flagged" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 text-muted-foreground/30 mx-auto" aria-label="No rumor risk" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Radio className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No hype data available.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">
              Social collectors run continuously. Data will appear once posts are collected.
            </p>
          </div>
        )}
      </GlassCard>

      {/* ── Social Sources panel ── */}
      <GlassCard>
        <div className="flex items-center gap-2 p-4 border-b border-border/50">
          <Filter className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold">Social Sources</p>
          {sources && (
            <span className="text-xs text-muted-foreground">({sources.length})</span>
          )}
        </div>

        {sourcesLoading ? (
          <SkeletonRows n={3} />
        ) : sources && sources.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-border/30">
            {sources.map((src) => (
              <div key={src.id} className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="text-sm font-medium text-foreground">{src.name}</p>
                    <p className="text-[10px] text-muted-foreground uppercase mt-0.5">{src.sourceType}</p>
                  </div>
                  <span className={cn(
                    'rounded-full border px-2 py-0.5 text-[10px] font-medium',
                    src.enabled
                      ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                      : 'border-border bg-muted/20 text-muted-foreground',
                  )}>
                    {src.enabled ? 'Active' : 'Paused'}
                  </span>
                </div>

                <TrustScoreBar score={src.trustScore} />

                {src.lastSuccessAt && (
                  <div className="flex items-center gap-1 mt-2">
                    <Clock className="h-3 w-3 text-muted-foreground/50" />
                    <p className="text-[10px] text-muted-foreground/70">
                      Last success: {new Date(src.lastSuccessAt).toLocaleString('en-EG', { dateStyle: 'short', timeStyle: 'short' })}
                    </p>
                  </div>
                )}

                {src.consecutiveFailures > 0 && (
                  <p className="text-[10px] text-red-400 mt-1">
                    {src.consecutiveFailures} consecutive failure{src.consecutiveFailures !== 1 ? 's' : ''}
                  </p>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="p-8 text-center">
            <Radio className="h-6 w-6 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No social sources configured.</p>
          </div>
        )}
      </GlassCard>

      {/* ── Disclaimer ── */}
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/5 px-4 py-3 text-center space-y-1">
        <p className="text-xs font-medium text-amber-400">
          Social signals are for awareness only. High hype without official disclosure is not investment advice.
        </p>
        <p className="text-xs text-muted-foreground/60">
          This is decision-support analysis only, not financial advice. All investments involve risk.
        </p>
      </div>
    </div>
  );
}
