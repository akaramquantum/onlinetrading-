import { cn } from '@/lib/utils';

type JobStatus = 'scheduled' | 'queued' | 'running' | 'success' | 'failed' | 'retrying' | 'dead_letter' | 'cancelled' | 'skipped';

const STATUS_CONFIG: Record<JobStatus, { label: string; dot: string; text: string; bg: string; border: string }> = {
  scheduled:   { label: 'Scheduled',   dot: 'bg-slate-400',   text: 'text-slate-500 dark:text-slate-400',   bg: 'bg-slate-500/10',   border: 'border-slate-500/20' },
  queued:      { label: 'Queued',      dot: 'bg-blue-400',    text: 'text-blue-600 dark:text-blue-400',     bg: 'bg-blue-500/10',    border: 'border-blue-500/20' },
  running:     { label: 'Running',     dot: 'bg-primary animate-pulse', text: 'text-primary', bg: 'bg-primary/10', border: 'border-primary/20' },
  success:     { label: 'Success',     dot: 'bg-emerald-400', text: 'text-emerald-600 dark:text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' },
  failed:      { label: 'Failed',      dot: 'bg-red-400',     text: 'text-red-600 dark:text-red-400',       bg: 'bg-red-500/10',     border: 'border-red-500/20' },
  retrying:    { label: 'Retrying',    dot: 'bg-amber-400',   text: 'text-amber-600 dark:text-amber-400',   bg: 'bg-amber-500/10',   border: 'border-amber-500/20' },
  dead_letter: { label: 'Dead Letter', dot: 'bg-red-600',     text: 'text-red-700 dark:text-red-500',       bg: 'bg-red-600/10',     border: 'border-red-600/20' },
  cancelled:   { label: 'Cancelled',   dot: 'bg-slate-500',   text: 'text-slate-500',                        bg: 'bg-slate-500/10',   border: 'border-slate-500/20' },
  skipped:     { label: 'Skipped',     dot: 'bg-slate-400',   text: 'text-slate-400',                        bg: 'bg-slate-400/10',   border: 'border-slate-400/20' },
};

export function JobStatusChip({ status }: { status: string }) {
  const cfg = STATUS_CONFIG[status as JobStatus] ?? STATUS_CONFIG.scheduled;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', cfg.bg, cfg.border, cfg.text)}>
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
