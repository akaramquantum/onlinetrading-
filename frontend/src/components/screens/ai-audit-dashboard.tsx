'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { Shield, Activity, CheckCircle, XCircle, Clock, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

const LABEL_COLORS: Record<string, string> = {
  'Strong Watch': 'text-emerald-400',
  'Watch': 'text-green-400',
  'Positive Momentum': 'text-cyan-400',
  'Wait for Confirmation': 'text-amber-400',
  'Neutral': 'text-slate-400',
  'Negative Pressure': 'text-orange-400',
  'High Risk': 'text-red-400',
  'Avoid for Now': 'text-red-500',
  'Rumor Risk': 'text-purple-400',
  'Data Insufficient': 'text-muted-foreground',
};

function StatusChip({ status }: { status: string }) {
  const cfg: Record<string, string> = {
    completed: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
    running: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/30 animate-pulse',
    failed: 'text-red-400 bg-red-400/10 border-red-400/30',
    pending: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
    partial: 'text-orange-400 bg-orange-400/10 border-orange-400/30',
  };
  return (
    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', cfg[status] ?? 'text-muted-foreground bg-muted/30 border-border')}>
      {status}
    </span>
  );
}

export function AiAuditDashboard() {
  const { data: stats } = useQuery({
    queryKey: ['analysis-stats'],
    queryFn: api.analysis.getStats,
    refetchInterval: 30_000,
  });

  const { data: recent, isLoading } = useQuery({
    queryKey: ['analysis-recent'],
    queryFn: () => api.analysis.getRecent(50),
    refetchInterval: 15_000,
  });

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        icon={<Shield className="h-5 w-5" />}
        title="AI Analysis Audit"
        subtitle="Full traceability of every agent run, input snapshot, and decision"
      />

      {/* Stats row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: 'Total Runs', value: stats?.total ?? '—', icon: Activity, color: 'text-primary' },
          { label: 'Completed', value: stats?.completed ?? '—', icon: CheckCircle, color: 'text-emerald-400' },
          { label: 'Failed', value: stats?.failed ?? '—', icon: XCircle, color: 'text-red-400' },
          { label: 'Running', value: stats?.running ?? '—', icon: Clock, color: 'text-cyan-400' },
          { label: 'Last 24h', value: stats?.last24h ?? '—', icon: TrendingUp, color: 'text-purple-400' },
        ].map(card => {
          const Icon = card.icon;
          return (
            <GlassCard key={card.label} className="p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-muted-foreground">{card.label}</span>
                <Icon className={cn('h-4 w-4', card.color)} />
              </div>
              <div className="text-2xl font-bold">{card.value}</div>
            </GlassCard>
          );
        })}
      </div>

      {/* Recent runs table */}
      <GlassCard>
        <div className="flex items-center gap-2 p-4 border-b border-border/50">
          <Activity className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">Recent Analysis Runs</span>
        </div>

        {isLoading ? (
          <div className="space-y-2 p-4">
            {[...Array(8)].map((_, i) => <div key={i} className="h-10 rounded shimmer" />)}
          </div>
        ) : recent?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/50">
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Symbol</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Decision</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground">Score</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Confidence</th>
                  <th className="text-right px-4 py-2.5 text-xs font-medium text-muted-foreground hidden md:table-cell">Risk</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground hidden lg:table-cell">Agents</th>
                  <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Time</th>
                </tr>
              </thead>
              <tbody>
                {recent.map(run => (
                  <tr key={run.id} className="border-b border-border/30 hover:bg-white/[0.02] transition-colors">
                    <td className="px-4 py-3">
                      <Link href={`/stocks/${run.symbol}`} className="font-mono text-sm font-semibold text-primary hover:underline">
                        {run.symbol}
                      </Link>
                    </td>
                    <td className="px-4 py-3">
                      <span className={cn('text-sm font-medium', LABEL_COLORS[run.finalLabel ?? 'Data Insufficient'])}>
                        {run.finalLabel ?? '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {run.finalScore?.toFixed(1) ?? '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums hidden md:table-cell text-xs text-muted-foreground">
                      {run.confidenceScore != null ? `${(run.confidenceScore * 100).toFixed(0)}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums hidden md:table-cell text-xs text-muted-foreground">
                      {run.riskScore != null ? `${(run.riskScore * 100).toFixed(0)}%` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusChip status={run.status} />
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-muted-foreground tabular-nums">
                      {run.agentsRun}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(run.createdAt).toLocaleString('en-EG', { timeStyle: 'short', dateStyle: 'short' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-12 text-center">
            <Shield className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No analysis runs yet.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Navigate to a stock and click "Run Analysis" to start.</p>
          </div>
        )}
      </GlassCard>

      <p className="text-xs text-muted-foreground/50 text-center">
        This is decision-support analysis only, not financial advice. All investments involve risk.
      </p>
    </div>
  );
}
