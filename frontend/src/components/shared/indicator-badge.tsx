'use client';

import { cn } from '@/lib/utils';

type TrendDir = 'bullish' | 'bearish' | 'sideways' | null | undefined;

const trendStyle: Record<string, string> = {
  bullish: 'text-emerald-400 bg-emerald-400/10 border-emerald-400/30',
  bearish: 'text-red-400 bg-red-400/10 border-red-400/30',
  sideways: 'text-amber-400 bg-amber-400/10 border-amber-400/30',
};

export function TrendBadge({ value, label }: { value: TrendDir; label?: string }) {
  if (!value) return <span className="text-muted-foreground text-xs">—</span>;
  return (
    <span className={cn('inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-medium', trendStyle[value])}>
      {value === 'bullish' ? '▲' : value === 'bearish' ? '▼' : '→'} {label ?? value}
    </span>
  );
}

export function RsiGauge({ value }: { value: number | null | undefined }) {
  if (value == null) return <span className="text-muted-foreground text-xs">—</span>;
  const color = value < 30 ? 'text-emerald-400' : value > 70 ? 'text-red-400' : 'text-foreground';
  const zone = value < 30 ? 'Oversold' : value > 70 ? 'Overbought' : 'Neutral';
  return (
    <div className="flex items-center gap-2">
      <span className={cn('text-lg font-bold tabular-nums', color)}>{value.toFixed(1)}</span>
      <span className={cn('text-xs', color)}>{zone}</span>
    </div>
  );
}

export function MacdIndicator({
  line, signal, histogram,
}: {
  line: number | null;
  signal: number | null;
  histogram: number | null;
}) {
  if (line == null) return <span className="text-muted-foreground text-xs">—</span>;
  const bullish = (histogram ?? 0) > 0;
  return (
    <div className="flex flex-col gap-0.5 text-xs tabular-nums">
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">MACD</span>
        <span>{line?.toFixed(3)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Signal</span>
        <span>{signal?.toFixed(3)}</span>
      </div>
      <div className="flex justify-between gap-4">
        <span className="text-muted-foreground">Hist</span>
        <span className={bullish ? 'text-emerald-400' : 'text-red-400'}>
          {histogram?.toFixed(3)}
        </span>
      </div>
    </div>
  );
}

export function TechnicalScoreBar({ score, label }: { score: number | null; label: string | null }) {
  if (score == null) return null;
  const color =
    score >= 70 ? 'bg-emerald-500' :
    score >= 55 ? 'bg-green-400' :
    score >= 45 ? 'bg-amber-400' :
    score >= 30 ? 'bg-orange-400' :
    'bg-red-500';
  const textColor =
    score >= 70 ? 'text-emerald-400' :
    score >= 55 ? 'text-green-400' :
    score >= 45 ? 'text-amber-400' :
    score >= 30 ? 'text-orange-400' :
    'text-red-400';
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className={cn('text-sm font-semibold', textColor)}>{label}</span>
        <span className={cn('text-lg font-bold tabular-nums', textColor)}>{score}</span>
      </div>
      <div className="h-2 w-full rounded-full bg-muted/50">
        <div
          className={cn('h-2 rounded-full transition-all', color)}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}
