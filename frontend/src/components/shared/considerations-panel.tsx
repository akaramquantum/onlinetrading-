'use client';

import * as React from 'react';
import {
  Eye, Bell, Target, AlertTriangle, Clock, TrendingUp, TrendingDown,
  CheckCircle2, XCircle, HelpCircle, Lightbulb,
} from 'lucide-react';
import Link from 'next/link';
import { GlassCard } from './glass-card';
import { cn } from '@/lib/utils';

export interface ConsiderationInput {
  symbol: string;
  finalLabel?: string | null;
  finalScore?: number | null;
  confidenceScore?: number | null;
  riskScore?: number | null;
  monitorConditions?: string[];
  // Live technical context (optional — when present, the suggestions get more specific)
  rsi14?: number | null;
  ma20?: number | null;
  ma50?: number | null;
  ma200?: number | null;
  support?: number | null;
  resistance?: number | null;
  lastPrice?: number | null;
}

/**
 * Translates a safe AI decision label + technical context into concrete
 * decision-support actions. NEVER says "Buy" / "Sell" / "Guaranteed" / etc.
 * Frames each item as a "consideration" or "next step" the user can take.
 */
function buildConsiderations(input: ConsiderationInput): Array<{
  icon: React.ComponentType<any>;
  iconClass: string;
  title: string;
  body: string;
  cta?: { label: string; href?: string };
}> {
  const items: Array<{
    icon: React.ComponentType<any>;
    iconClass: string;
    title: string;
    body: string;
    cta?: { label: string; href?: string };
  }> = [];

  const label = (input.finalLabel ?? 'Data Insufficient').trim();
  const symbol = input.symbol;
  const price = input.lastPrice;
  const resistance = input.resistance;
  const support = input.support;
  const rsi = input.rsi14;
  const ma50 = input.ma50;
  const ma200 = input.ma200;

  const fmt = (v: number | null | undefined) => (v == null ? '—' : v < 10 ? v.toFixed(3) : v.toFixed(2));

  // 1) Label-specific primary consideration
  switch (label) {
    case 'Strong Watch':
      items.push({
        icon: Eye,
        iconClass: 'text-emerald-400',
        title: 'High-priority watchlist candidate',
        body: 'Multiple technical and fundamental signals align positively. Add to your watchlist and monitor for a confirmation move on the next session.',
        cta: { label: 'Add to Watchlist', href: '/watchlist' },
      });
      if (resistance) {
        items.push({
          icon: Target,
          iconClass: 'text-emerald-400',
          title: `Watch the ${fmt(resistance)} EGP level`,
          body: `Resistance at ${fmt(resistance)} is the next key level. A confirmed close above this on rising volume strengthens the setup. Consider a price alert at this level.`,
          cta: { label: 'Set Price Alert', href: '/alerts' },
        });
      }
      break;

    case 'Watch':
    case 'Positive Momentum':
      items.push({
        icon: Eye,
        iconClass: 'text-emerald-400',
        title: 'Worth monitoring',
        body: 'Setup leans positive but is not yet decisive. Track daily for breakout, breakdown, or fading momentum before acting.',
        cta: { label: 'Add to Watchlist', href: '/watchlist' },
      });
      break;

    case 'Wait for Confirmation':
      items.push({
        icon: Clock,
        iconClass: 'text-amber-400',
        title: 'Pre-decision phase — no action yet',
        body: 'Indicators are mixed. Wait for a clear confirmation signal before any positioning decision. Two consecutive sessions in the same direction is a useful confirmation rule.',
      });
      if (rsi != null && rsi <= 35 && price && resistance) {
        items.push({
          icon: Target,
          iconClass: 'text-amber-400',
          title: 'Possible reversal zone',
          body: `RSI is in oversold territory (${rsi.toFixed(0)}). A bullish reversal candle on rising volume + a close back above ${fmt(ma50 ?? resistance)} would confirm a turn. Set an alert at this trigger if you're interested.`,
          cta: { label: 'Set Price Alert', href: '/alerts' },
        });
      }
      break;

    case 'Needs Official Confirmation':
      items.push({
        icon: AlertTriangle,
        iconClass: 'text-amber-400',
        title: 'Waiting on official disclosure',
        body: 'The move is significant but no matching company disclosure was found. Re-check the Disclosures tab and only act after the company communicates officially.',
        cta: { label: 'View Disclosures', href: `/disclosures?symbol=${symbol}` },
      });
      break;

    case 'Negative Pressure':
    case 'High Risk':
      items.push({
        icon: AlertTriangle,
        iconClass: 'text-red-400',
        title: 'Elevated downside risk',
        body: 'Technical setup is weak and risk is elevated. If you hold this symbol, review your stop level. If you do not, this is not a constructive entry zone — wait for a stabilization signal.',
      });
      if (support && price) {
        items.push({
          icon: Target,
          iconClass: 'text-red-400',
          title: `Key downside level: ${fmt(support)} EGP`,
          body: `Support at ${fmt(support)} is the next floor. A confirmed close below this with rising volume would extend the downtrend; a hold on declining volume is a possible stabilization sign.`,
        });
      }
      break;

    case 'Avoid for Now':
      items.push({
        icon: XCircle,
        iconClass: 'text-red-400',
        title: 'Strong red flags — stand aside',
        body: 'Multiple negative signals stack together. Best action: do nothing until the picture changes. Set an alert to re-evaluate if/when a key recovery level is reclaimed.',
      });
      break;

    case 'Rumor Risk':
      items.push({
        icon: AlertTriangle,
        iconClass: 'text-orange-400',
        title: 'Social hype detected — no official confirmation',
        body: 'Social volume is elevated but no official EGX disclosure was found. Treat any price move with caution — wait for confirmation from official sources.',
        cta: { label: 'Check Social Monitor', href: '/social' },
      });
      break;

    case 'Data Insufficient':
      items.push({
        icon: HelpCircle,
        iconClass: 'text-muted-foreground',
        title: 'Not enough data to form a view',
        body: 'The AI engine could not collect enough recent price/news/disclosure data for this symbol to produce a confident signal. Re-run analysis later, or check the AI Audit page for what was missing.',
        cta: { label: 'AI Audit', href: '/audit' },
      });
      break;

    default:
      items.push({
        icon: Eye,
        iconClass: 'text-muted-foreground',
        title: 'Monitor for new signals',
        body: 'No strong directional signal at the moment. Re-evaluate after the next session or after fresh disclosure / news.',
      });
  }

  // 2) Cross-cutting suggestion: technical-trend context
  if (price && ma200 && Math.abs((price - ma200) / ma200) > 0.15) {
    const above = price > ma200;
    items.push({
      icon: above ? TrendingUp : TrendingDown,
      iconClass: above ? 'text-emerald-400' : 'text-red-400',
      title: above ? 'Long-term trend supportive' : 'Long-term trend against you',
      body: above
        ? `Price is ${(((price - ma200) / ma200) * 100).toFixed(1)}% above the 200-day average — the long-term trend is constructive. Pullbacks toward ${fmt(ma200)} are higher-probability re-entry zones.`
        : `Price is ${(((ma200 - price) / ma200) * 100).toFixed(1)}% below the 200-day average — the long-term trend is unfavorable. Bounces are higher-risk and typically need confirmation through ${fmt(ma200)} to flip the trend.`,
    });
  }

  // 3) Always include a "re-evaluate" reminder
  items.push({
    icon: Lightbulb,
    iconClass: 'text-blue-400',
    title: 'Refresh before deciding',
    body: 'AI signals decay quickly. If the last analysis is older than 30 minutes during market hours, click "Run AI Analysis" to recompute with the latest data before any decision.',
  });

  return items;
}

export function ConsiderationsPanel({ input }: { input: ConsiderationInput }) {
  const items = React.useMemo(() => buildConsiderations(input), [input]);

  const conf = input.confidenceScore ?? null;
  const risk = input.riskScore ?? null;

  return (
    <GlassCard className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-primary" />
          <span className="text-sm font-semibold">What To Do Next</span>
          <span className="text-[10px] text-muted-foreground uppercase tracking-wider">
            Decision-support only
          </span>
        </div>
        <div className="flex gap-2 text-[10px] text-muted-foreground">
          {conf != null && (
            <span>Confidence <span className="text-emerald-400 font-semibold">{Math.round(conf * 100)}%</span></span>
          )}
          {risk != null && (
            <span>Risk <span className={cn('font-semibold', risk >= 0.6 ? 'text-red-400' : risk >= 0.4 ? 'text-amber-400' : 'text-emerald-400')}>{Math.round(risk * 100)}%</span></span>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {items.map((item, i) => {
          const Icon = item.icon;
          return (
            <div
              key={i}
              className="flex items-start gap-3 rounded-lg border border-border/30 bg-card/30 p-3 hover:bg-card/50 hover:border-border/60 transition-colors"
            >
              <div className={cn('mt-0.5 flex h-7 w-7 items-center justify-center rounded-lg bg-card border border-border/40 shrink-0', item.iconClass)}>
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{item.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{item.body}</p>
                {item.cta && (
                  item.cta.href ? (
                    <Link
                      href={item.cta.href}
                      className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline"
                    >
                      {item.cta.label} →
                    </Link>
                  ) : (
                    <span className="mt-2 inline-block text-[11px] font-semibold text-primary">{item.cta.label}</span>
                  )
                )}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-4 text-[10px] text-muted-foreground/60 flex items-start gap-1.5">
        <AlertTriangle className="h-3 w-3 mt-0.5 shrink-0 text-amber-400/60" />
        These are framed considerations, not investment recommendations. The platform never says "buy" or "sell". All decisions and risk are yours.
      </p>
    </GlassCard>
  );
}
