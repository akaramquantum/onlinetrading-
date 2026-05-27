import { cn } from '@/lib/utils';

const SENTIMENT_CONFIG: Record<string, { label: string; cls: string; dot: string }> = {
  positive: { label: 'Positive', cls: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400', dot: 'bg-emerald-400' },
  negative: { label: 'Negative', cls: 'bg-red-500/10    border-red-500/20    text-red-400',     dot: 'bg-red-400'     },
  neutral:  { label: 'Neutral',  cls: 'bg-slate-500/10  border-slate-500/20  text-slate-400',   dot: 'bg-slate-400'   },
  mixed:    { label: 'Mixed',    cls: 'bg-amber-500/10  border-amber-500/20  text-amber-400',   dot: 'bg-amber-400'   },
};

export function SentimentChip({ sentiment }: { sentiment: string | null }) {
  if (!sentiment) return <span className="text-xs text-muted-foreground/50">—</span>;
  const cfg = SENTIMENT_CONFIG[sentiment] ?? SENTIMENT_CONFIG.neutral;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium', cfg.cls)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
}
