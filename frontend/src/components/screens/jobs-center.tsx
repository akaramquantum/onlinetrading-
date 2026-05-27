'use client';

import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Server, RotateCcw, ChevronLeft, ChevronRight, RefreshCw,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { JobStatusChip } from '@/components/shared/job-status-chip';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const STATUS_OPTIONS = [
  { value: '', label: 'All Statuses' },
  { value: 'running', label: 'Running' },
  { value: 'queued', label: 'Queued' },
  { value: 'success', label: 'Success' },
  { value: 'failed', label: 'Failed' },
  { value: 'dead_letter', label: 'Dead Letter' },
  { value: 'retrying', label: 'Retrying' },
];

function fmtDuration(ms: number | null): string {
  if (ms == null) return '—';
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.floor(ms / 60_000)}m ${Math.floor((ms % 60_000) / 1000)}s`;
}

export default function JobsCenter() {
  const queryClient = useQueryClient();

  const [status, setStatus] = React.useState('');
  const [jobTypeFilter, setJobTypeFilter] = React.useState('');
  const [page, setPage] = React.useState(1);
  const LIMIT = 25;

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['jobs-paginated', page, status, jobTypeFilter],
    queryFn: () =>
      api.operations.jobsPaginated({
        page,
        limit: LIMIT,
        ...(status ? { status } : {}),
        ...(jobTypeFilter.trim() ? { jobType: jobTypeFilter.trim() } : {}),
      }),
    refetchInterval: 15_000,
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => api.operations.retry(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['jobs-paginated'] });
    },
  });

  const totalPages = data ? Math.max(1, Math.ceil(data.total / LIMIT)) : 1;

  function handleFilterChange() {
    setPage(1);
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Background Jobs"
        subtitle="Paginated view of all background job executions"
        icon={<Server className="h-5 w-5" />}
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

      {/* ── Filter bar ── */}
      <GlassCard className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">Status</label>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); handleFilterChange(); }}
              className="rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary/40"
            >
              {STATUS_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label className="text-xs font-medium text-muted-foreground">Job Type</label>
            <input
              type="text"
              value={jobTypeFilter}
              onChange={(e) => { setJobTypeFilter(e.target.value); handleFilterChange(); }}
              placeholder="e.g. price_fetch"
              className="rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/50 focus:outline-none focus:ring-1 focus:ring-primary/40 w-48"
            />
          </div>

          <div className="flex flex-col gap-1 text-xs text-muted-foreground">
            <span className="text-transparent select-none">.</span>
            <span className="py-1.5">
              {data ? `${data.total.toLocaleString()} total` : '—'}
            </span>
          </div>
        </div>
      </GlassCard>

      {/* ── Table ── */}
      <GlassCard>
        {isLoading ? (
          <div className="space-y-2 p-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="h-10 rounded-lg animate-pulse bg-muted/30" />
            ))}
          </div>
        ) : !data?.items?.length ? (
          <div className="p-14 text-center">
            <Server className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No jobs found.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Try changing filters or wait for workers to run.</p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/50">
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Created At</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Job Type</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duration</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Rows In/Out</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Worker</th>
                    <th className="text-left px-4 py-2.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">Error</th>
                    <th className="px-4 py-2.5" />
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((job) => (
                    <tr key={job.id} className="border-b border-border/20 hover:bg-white/[0.02] transition-colors">
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(job.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-foreground/80 max-w-[160px] truncate">
                        {job.jobType}
                      </td>
                      <td className="px-4 py-3">
                        <JobStatusChip status={job.status} />
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {fmtDuration(job.durationMs)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">
                        {job.rowsIn != null || job.rowsOut != null
                          ? `${job.rowsIn ?? '—'} / ${job.rowsOut ?? '—'}`
                          : '—'}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground max-w-[120px] truncate">
                        {job.worker ?? '—'}
                      </td>
                      <td className="px-4 py-3 text-xs text-red-400/80 max-w-[200px] truncate" title={job.errors ?? ''}>
                        {job.errors ? job.errors.slice(0, 60) + (job.errors.length > 60 ? '…' : '') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        {job.status === 'failed' || job.status === 'dead_letter' ? (
                          <button
                            onClick={() => retryMutation.mutate(job.id)}
                            disabled={retryMutation.isPending}
                            className="flex items-center gap-1 rounded-md border border-border/50 bg-card/60 px-2 py-1 text-xs text-muted-foreground hover:text-foreground hover:border-primary/40 transition-all disabled:opacity-50"
                            title="Retry this job"
                          >
                            <RefreshCw className="h-3 w-3" />
                            Retry
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between px-4 py-3 border-t border-border/30">
              <span className="text-xs text-muted-foreground">
                Page {page} of {totalPages} — {data.total.toLocaleString()} records
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="flex items-center gap-1 rounded-lg border border-border/50 bg-card/60 px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40 transition-all"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="flex items-center gap-1 rounded-lg border border-border/50 bg-card/60 px-2.5 py-1.5 text-xs text-muted-foreground hover:text-foreground disabled:opacity-40 transition-all"
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </>
        )}
      </GlassCard>
    </div>
  );
}
