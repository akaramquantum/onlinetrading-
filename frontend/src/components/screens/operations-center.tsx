'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Activity, Server, CheckCircle2, XCircle, RefreshCw,
  AlertTriangle, Clock, Loader2, RotateCcw, Database, Zap,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { JobStatusChip } from '@/components/shared/job-status-chip';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

// ─── Sparkline ────────────────────────────────────────────────────────────────
function Sparkline({ data }: { data: { day: string; success: number; failed: number }[] }) {
  const max = Math.max(...data.map((d) => d.success + d.failed), 1);
  return (
    <div className="flex items-end gap-0.5 h-8">
      {data.map((d, i) => (
        <div
          key={i}
          className="flex flex-col-reverse items-center gap-0 flex-1 h-full"
          title={`${d.day}: ${d.success} ok, ${d.failed} fail`}
        >
          <div
            className="w-full bg-emerald-500/60 rounded-sm transition-all"
            style={{ height: `${(d.success / max) * 100}%` }}
          />
          {d.failed > 0 && (
            <div
              className="w-full bg-red-500/70 rounded-sm transition-all"
              style={{ height: `${(d.failed / max) * 100}%` }}
            />
          )}
        </div>
      ))}
    </div>
  );
}

// ─── Freshness status chip ─────────────────────────────────────────────────────
function FreshnessChip({ status }: { status: string }) {
  const map: Record<string, { label: string; cls: string }> = {
    fresh:   { label: 'Fresh',   cls: 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' },
    stale:   { label: 'Stale',   cls: 'bg-amber-400/10 text-amber-400 border border-amber-400/20' },
    error:   { label: 'Error',   cls: 'bg-red-500/10 text-red-400 border border-red-500/20' },
    unknown: { label: 'Unknown', cls: 'bg-muted/30 text-muted-foreground border border-border/30' },
  };
  const cfg = map[status] ?? map.unknown;
  return (
    <span className={cn('rounded-full px-2 py-0.5 text-xs font-medium', cfg.cls)}>
      {cfg.label}
    </span>
  );
}

// ─── Source status dot ─────────────────────────────────────────────────────────
function StatusDot({ status }: { status: string }) {
  const cls =
    status === 'ok' || status === 'healthy'
      ? 'bg-emerald-400'
      : status === 'error' || status === 'failed'
      ? 'bg-red-400'
      : 'bg-amber-400';
  return <span className={cn('h-2 w-2 rounded-full shrink-0', cls)} />;
}

// ─── Relative time ─────────────────────────────────────────────────────────────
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

// ─── Main component ────────────────────────────────────────────────────────────
export function OperationsCenter() {
  const { data: overview, isLoading, isError, refetch } = useQuery({
    queryKey: ['ops-overview'],
    queryFn: api.operations.overview,
    refetchInterval: 8_000,
  });

  const { data: sources } = useQuery({
    queryKey: ['sources-health'],
    queryFn: api.operations.sourceHealth,
    refetchInterval: 30_000,
  });

  const { data: sparklines } = useQuery({
    queryKey: ['ops-sparklines'],
    queryFn: () => api.operations.sparklines(),
    refetchInterval: 60_000,
  });

  const { data: jobTypes } = useQuery({
    queryKey: ['ops-job-types'],
    queryFn: api.operations.jobTypes,
    refetchInterval: 30_000,
  });

  const { data: freshness } = useQuery({
    queryKey: ['ops-freshness'],
    queryFn: api.operations.freshness,
    refetchInterval: 30_000,
  });

  // SSE for live job stream
  React.useEffect(() => {
    const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const token = typeof window !== 'undefined' ? localStorage.getItem('egx_access_token') : null;
    const url = `${API_BASE}/api/v1/operations/stream${token ? `?token=${token}` : ''}`;
    const es = new EventSource(url);
    es.onerror = () => es.close();
    return () => es.close();
  }, []);

  const statsCards = [
    { label: 'Running',      value: overview?.running ?? 0,     icon: Loader2,       color: 'text-primary',      iconClass: 'animate-spin' },
    { label: 'Queued',       value: overview?.queued ?? 0,      icon: Clock,         color: 'text-blue-400',     iconClass: '' },
    { label: 'Failed',       value: overview?.failed ?? 0,      icon: XCircle,       color: 'text-red-400',      iconClass: '' },
    { label: 'Dead Letter',  value: overview?.deadLetter ?? 0,  icon: AlertTriangle, color: 'text-rose-400',     iconClass: '' },
    { label: 'Success 24h',  value: overview ? `${overview.successRateLast24h}%` : '—', icon: CheckCircle2, color: 'text-emerald-400', iconClass: '' },
  ];

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Operations Center"
        subtitle="Live background jobs, agents, and source health"
        icon={<Activity className="h-5 w-5" />}
        actions={
          <button
            onClick={() => refetch()}
            className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-card transition-all"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Refresh
          </button>
        }
      />

      {/* ── Stats row ── */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {statsCards.map((s) => {
          const Icon = s.icon;
          return (
            <GlassCard key={s.label} className="p-4 text-center">
              <div className="flex justify-center mb-2">
                <Icon className={cn('h-5 w-5', s.color, s.iconClass)} />
              </div>
              <p className="text-xl font-bold text-foreground">{isLoading ? '…' : s.value}</p>
              <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
            </GlassCard>
          );
        })}
      </div>

      {/* ── Error banner ── */}
      {isError && (
        <GlassCard className="flex items-center gap-3 p-4 border-red-500/20 bg-red-500/5">
          <XCircle className="h-4 w-4 text-red-400 shrink-0" />
          <div>
            <p className="text-sm font-medium text-red-400">API Unreachable</p>
            <p className="text-xs text-muted-foreground">Make sure the NestJS API is running on port 3001.</p>
          </div>
        </GlassCard>
      )}

      {/* ── Sparkline + 7-day summary ── */}
      {sparklines && sparklines.length > 0 && (
        <GlassCard className="p-5">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-primary" />
              <p className="text-sm font-semibold text-foreground">7-Day Job Activity</p>
            </div>
            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-emerald-500/60 inline-block" /> Success</span>
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-sm bg-red-500/70 inline-block" /> Failed</span>
            </div>
          </div>
          <Sparkline data={sparklines} />
        </GlassCard>
      )}

      {/* ── Job Type Table ── */}
      <GlassCard>
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <Server className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Job Types</p>
          </div>
          {jobTypes && (
            <span className="text-xs text-muted-foreground">{jobTypes.length} types</span>
          )}
        </div>
        {!jobTypes ? (
          <div className="space-y-2 p-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-10 rounded-lg animate-pulse bg-muted/30" />
            ))}
          </div>
        ) : jobTypes.length === 0 ? (
          <div className="p-10 text-center">
            <Server className="h-7 w-7 text-muted-foreground/30 mx-auto mb-2" />
            <p className="text-sm text-muted-foreground">No job types recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Job Type</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Last Success</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Last Failure</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Success 7d</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Avg Duration</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Running</th>
                </tr>
              </thead>
              <tbody>
                {jobTypes.map((jt) => (
                  <tr key={jt.jobType} className="border-b border-border/20 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-foreground/80">{jt.jobType}</td>
                    <td className="px-4 py-3 text-xs text-emerald-400">{relTime(jt.lastSuccess)}</td>
                    <td className="px-4 py-3 text-xs text-red-400">{relTime(jt.lastFailure)}</td>
                    <td className="px-4 py-3 text-xs text-foreground">{jt.successCount7d}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {jt.avgDurationMs != null ? `${jt.avgDurationMs}ms` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {jt.running > 0 ? (
                        <span className="rounded-full px-2 py-0.5 text-xs font-medium bg-blue-500/10 text-blue-400">
                          {jt.running}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>

      {/* ── Data Freshness Panel ── */}
      <GlassCard>
        <div className="flex items-center gap-2 p-4 border-b border-border/50">
          <Database className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">Data Freshness</p>
        </div>
        {!freshness ? (
          <div className="space-y-2 p-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-8 rounded-lg animate-pulse bg-muted/30" />
            ))}
          </div>
        ) : freshness.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-muted-foreground">No freshness data available.</p>
          </div>
        ) : (
          <div className="divide-y divide-border/20">
            {freshness.map((f) => (
              <div key={f.category} className="flex items-center justify-between px-4 py-3">
                <div>
                  <p className="text-sm font-medium text-foreground capitalize">{f.category.replace(/_/g, ' ')}</p>
                  {f.lastUpdatedAt && (
                    <p className="text-xs text-muted-foreground">
                      Updated {relTime(f.lastUpdatedAt)}
                      {f.staleSinceMinutes != null && f.staleSinceMinutes > 0 && (
                        <span className="text-amber-400 ml-1">· {f.staleSinceMinutes}m stale</span>
                      )}
                    </p>
                  )}
                </div>
                <FreshnessChip status={f.status} />
              </div>
            ))}
          </div>
        )}
      </GlassCard>

      {/* ── Source Health Grid ── */}
      <GlassCard>
        <div className="flex items-center gap-2 p-4 border-b border-border/50">
          <Activity className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">Source Health</p>
        </div>
        {sources?.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
            {sources.map((src) => {
              const isCritical = (src.consecutiveFailures ?? 0) > 2;
              return (
                <div
                  key={src.id}
                  className={cn(
                    'rounded-xl border p-3 transition-colors',
                    isCritical
                      ? 'border-red-500/40 bg-red-500/5'
                      : 'border-border/30 bg-card/40',
                  )}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <StatusDot status={src.status} />
                    <p className="text-sm font-medium text-foreground truncate flex-1">{src.sourceName}</p>
                    <JobStatusChip
                      status={
                        src.status === 'ok' || src.status === 'healthy'
                          ? 'success'
                          : src.status === 'error' || src.status === 'failed'
                          ? 'failed'
                          : 'scheduled'
                      }
                    />
                  </div>
                  <p className="text-xs text-muted-foreground capitalize mb-2">{src.sourceType.replace(/_/g, ' ')}</p>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>Last ok: <span className="text-emerald-400">{relTime(src.lastSuccess)}</span></span>
                    {(src.consecutiveFailures ?? 0) > 0 && (
                      <span className="text-red-400">{src.consecutiveFailures} fails</span>
                    )}
                  </div>
                  {src.lastFailure && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Last fail: <span className="text-red-400">{relTime(src.lastFailure)}</span>
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div className="p-8 text-center">
            <p className="text-sm text-muted-foreground">No sources registered yet.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Sources are registered in Milestone 2.</p>
          </div>
        )}
      </GlassCard>

      {/* ── Recent Jobs (from overview) ── */}
      <GlassCard>
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold text-foreground">Recent Jobs</p>
          </div>
          {overview && (
            <span className="text-xs text-muted-foreground">{overview.recentJobs.length} jobs</span>
          )}
        </div>
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-10 rounded-lg animate-pulse bg-muted/30" />
            ))}
          </div>
        ) : overview?.recentJobs?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Job Type</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duration</th>
                  <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Created</th>
                </tr>
              </thead>
              <tbody>
                {overview.recentJobs.map((job) => (
                  <tr key={job.id} className="border-b border-border/30 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-foreground/80">{job.jobType}</td>
                    <td className="px-4 py-3"><JobStatusChip status={job.status} /></td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {job.durationMs ? `${job.durationMs}ms` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(job.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Server className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No jobs recorded yet.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Jobs will appear here as background workers run.</p>
          </div>
        )}
      </GlassCard>
    </div>
  );
}
