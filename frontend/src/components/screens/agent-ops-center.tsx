'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Zap, RotateCcw } from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// ─── Helpers ──────────────────────────────────────────────────────────────────
function fmtDuration(ms: number | null | undefined): string {
  if (ms == null) return '—';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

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

function formatAgentName(name: string): string {
  return name
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function agentStatus(total: number, failed: number): { label: string; cls: string } {
  if (total === 0) return { label: 'No Data', cls: 'bg-muted/30 text-muted-foreground border border-border/30' };
  const ratio = failed / total;
  if (ratio >= 0.2) return { label: 'Critical', cls: 'bg-red-500/10 text-red-400 border border-red-500/20' };
  if (ratio > 0 && ratio < 0.2) return { label: 'Degraded', cls: 'bg-amber-400/10 text-amber-400 border border-amber-400/20' };
  return { label: 'Healthy', cls: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' };
}

// ─── Confidence bar ────────────────────────────────────────────────────────────
function ConfidenceBar({ score }: { score: number | null | undefined }) {
  if (score == null) return <span className="text-xs text-muted-foreground">—</span>;
  const pct = Math.max(0, Math.min(100, score));
  const color = pct >= 70 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-400' : 'bg-red-400';
  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 rounded-full bg-muted/30">
        <div className={cn('h-full rounded-full transition-all', color)} style={{ width: `${pct}%` }} />
      </div>
      <span className="text-xs text-muted-foreground w-8 text-right">{pct.toFixed(0)}</span>
    </div>
  );
}

// ─── Main component ────────────────────────────────────────────────────────────
export default function AgentOpsCenter() {
  const { data: agents, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['agent-ops'],
    queryFn: api.operations.agentOps,
    refetchInterval: 30_000,
  });

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Agent Operations"
        subtitle="Per-agent performance statistics for the last 7 days"
        icon={<Zap className="h-5 w-5" />}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-48 rounded-2xl animate-pulse bg-muted/30" />
          ))}
        </div>
      ) : !agents?.length ? (
        <GlassCard className="p-14 text-center">
          <Zap className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No agent data available yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Agent stats will appear after the AI analysis pipeline runs.</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {agents.map((agent) => {
            const status = agentStatus(agent.totalRuns7d, agent.failed7d);
            const successPct =
              agent.totalRuns7d > 0
                ? ((agent.completed7d / agent.totalRuns7d) * 100).toFixed(0)
                : '0';

            return (
              <GlassCard key={agent.agentName} className="p-5 flex flex-col gap-4">
                {/* Header */}
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-foreground leading-tight">
                      {formatAgentName(agent.agentName)}
                    </p>
                    <p className="font-mono text-xs text-muted-foreground/60 mt-0.5">{agent.agentName}</p>
                  </div>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium shrink-0', status.cls)}>
                    {status.label}
                  </span>
                </div>

                {/* Stats grid */}
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/20 py-2 px-1">
                    <p className="text-base font-bold text-foreground">{agent.totalRuns7d}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">Total</p>
                  </div>
                  <div className="rounded-lg bg-emerald-500/5 py-2 px-1">
                    <p className="text-base font-bold text-emerald-400">{agent.completed7d}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">Done</p>
                  </div>
                  <div className="rounded-lg bg-red-500/5 py-2 px-1">
                    <p className="text-base font-bold text-red-400">{agent.failed7d}</p>
                    <p className="text-[10px] text-muted-foreground uppercase tracking-wide mt-0.5">Failed</p>
                  </div>
                </div>

                {/* Success rate bar */}
                <div>
                  <div className="flex justify-between text-[10px] text-muted-foreground mb-1">
                    <span>Success rate</span>
                    <span>{successPct}%</span>
                  </div>
                  <div className="h-1 rounded-full bg-muted/30">
                    <div
                      className={cn('h-full rounded-full transition-all', Number(successPct) >= 80 ? 'bg-emerald-500' : Number(successPct) >= 50 ? 'bg-amber-400' : 'bg-red-400')}
                      style={{ width: `${successPct}%` }}
                    />
                  </div>
                </div>

                {/* Meta info */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Avg Duration</span>
                    <span className="text-foreground/80 font-mono">{fmtDuration(agent.avgDurationMs)}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs gap-3">
                    <span className="text-muted-foreground shrink-0">Avg Confidence</span>
                    <div className="flex-1 min-w-0">
                      <ConfidenceBar score={agent.avgConfidenceScore != null ? agent.avgConfidenceScore * 100 : null} />
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Last Run</span>
                    <span className="text-foreground/60">{relTime(agent.lastRunAt)}</span>
                  </div>
                </div>
              </GlassCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
