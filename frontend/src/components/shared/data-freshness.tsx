'use client';

import * as React from 'react';
import { Radio, Clock, Database, Info } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DataFreshnessProps {
  /** ISO timestamp of when this data point was last written */
  lastUpdated: string | null | undefined;
  /** Whether EGX session is currently open */
  sessionOpen: boolean;
  /** Bar resolution the user is looking at (daily / intraday / realtime) */
  resolution?: 'daily' | 'intraday' | 'realtime';
}

/**
 * Honest data-freshness pill: shows the user exactly how fresh the price they're
 * looking at is. Three states:
 *
 *   • REAL-TIME  — last update < 60s, session open, resolution=realtime
 *   • DELAYED    — session open but last update is the previous bar (Yahoo lag)
 *   • END-OF-DAY — session closed; data is yesterday's close
 *
 * Includes a tooltip explaining where the data comes from so the user is never
 * misled about latency.
 */
export function DataFreshness({ lastUpdated, sessionOpen, resolution = 'daily' }: DataFreshnessProps) {
  const [now, setNow] = React.useState(() => Date.now());
  React.useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  if (!lastUpdated) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-muted/40 border border-border/40 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
        <Database className="h-3 w-3" /> No Data
      </span>
    );
  }

  const ts = new Date(lastUpdated).getTime();
  const ageMs = now - ts;
  const ageMin = Math.floor(ageMs / 60_000);
  const ageHr = Math.floor(ageMin / 60);
  const ageDay = Math.floor(ageHr / 24);

  let mode: 'realtime' | 'delayed' | 'eod' = 'eod';
  if (resolution === 'realtime' && ageMs < 60_000 && sessionOpen) mode = 'realtime';
  else if (sessionOpen && ageDay === 0) mode = 'delayed';
  else mode = 'eod';

  let label = '';
  let sub = '';
  if (mode === 'realtime') {
    label = 'Live';
    sub = ageMin < 1 ? 'just now' : `${ageMin}m ago`;
  } else if (mode === 'delayed') {
    label = 'Delayed';
    sub =
      ageMin < 60 ? `${ageMin}m delay` :
      ageHr < 24  ? `${ageHr}h delay` :
      'previous session';
  } else {
    label = 'End-of-Day';
    sub =
      ageDay === 0 ? "yesterday's close" :
      ageDay === 1 ? '1 day old'         :
      `${ageDay} days old`;
  }

  const cfg = {
    realtime: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30', icon: Radio,    pulse: true  },
    delayed:  { bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/30',   icon: Clock,    pulse: false },
    eod:      { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-500/30',    icon: Database, pulse: false },
  }[mode];

  const Icon = cfg.icon;

  const tooltipText = {
    realtime: 'Real-time tick data — updated within the last minute from the live exchange feed.',
    delayed:  'Delayed price data. EGX session is open but Yahoo Finance publishes EGX with a 15–30 minute lag. For sub-minute live ticks, configure a Twelve Data API key in .env.',
    eod:      'End-of-day data. EGX session is closed (Sun–Thu, 10:00–15:30 Cairo). Showing the last completed trading bar.',
  }[mode];

  return (
    <span
      title={tooltipText}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider',
        cfg.bg, cfg.text, cfg.border,
      )}
    >
      <span className="relative inline-flex">
        {cfg.pulse && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/50 opacity-75" />
        )}
        <Icon className="h-3 w-3 relative" />
      </span>
      <span>{label}</span>
      <span className="opacity-60 normal-case font-normal">· {sub}</span>
      <Info className="h-2.5 w-2.5 opacity-50" />
    </span>
  );
}
