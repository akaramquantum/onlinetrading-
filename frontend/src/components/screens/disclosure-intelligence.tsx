'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  FileText, ExternalLink, RefreshCw, Shield,
  CheckCircle2, AlertCircle, Clock,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const EVENT_TYPE_LABELS: Record<string, { label: string; color: string }> = {
  earnings:          { label: 'Earnings',        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
  dividend:          { label: 'Dividend',         color: 'text-primary bg-primary/10 border-primary/20' },
  capital_increase:  { label: 'Capital Increase', color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
  acquisition:       { label: 'Acquisition',      color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
  management_change: { label: 'Management',       color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
  regulatory:        { label: 'Regulatory',       color: 'text-orange-400 bg-orange-500/10 border-orange-500/20' },
  general:           { label: 'General',          color: 'text-muted-foreground bg-muted/30 border-border' },
};

function EventTypeChip({ eventType }: { eventType: string | null }) {
  const cfg = EVENT_TYPE_LABELS[eventType ?? 'general'] ?? EVENT_TYPE_LABELS.general;
  return (
    <span className={cn('inline-flex items-center rounded border px-2 py-0.5 text-[10px] font-medium', cfg.color)}>
      {cfg.label}
    </span>
  );
}

export function DisclosureIntelligence() {
  const [symbol, setSymbol] = React.useState('');
  const [debouncedSymbol, setDebouncedSymbol] = React.useState('');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSymbol(symbol.trim().toUpperCase()), 400);
    return () => clearTimeout(t);
  }, [symbol]);

  const { data: stats } = useQuery({ queryKey: ['disc-stats'], queryFn: api.disclosures.stats, refetchInterval: 60_000 });

  const { data: disclosures, isLoading, refetch } = useQuery({
    queryKey: ['disclosures', debouncedSymbol],
    queryFn: () => api.disclosures.list({ symbol: debouncedSymbol || undefined, limit: 50 }),
    refetchInterval: 60_000,
  });

  const noData = !isLoading && (disclosures?.total ?? 0) === 0;

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="Disclosure Intelligence"
        subtitle="Official EGX company disclosures and regulatory filings"
        icon={<FileText className="h-5 w-5" />}
        actions={
          <button onClick={() => refetch()} className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all">
            <RefreshCw className="h-3.5 w-3.5" />Refresh
          </button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { label: 'Total Disclosures', value: stats?.total?.toLocaleString() ?? '—', icon: FileText, color: 'text-primary' },
          { label: 'Last 24 Hours',     value: stats?.last24hCount?.toLocaleString() ?? '—', icon: Clock, color: 'text-blue-400' },
          { label: 'With AI Analysis',  value: stats?.withImpact?.toLocaleString() ?? '—', icon: Shield, color: 'text-emerald-400' },
        ].map(s => {
          const Icon = s.icon;
          return (
            <GlassCard key={s.label} className="p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground uppercase tracking-wide">{s.label}</p>
                <Icon className={cn('h-4 w-4', s.color)} />
              </div>
              <p className="text-xl font-bold text-foreground">{s.value}</p>
            </GlassCard>
          );
        })}
      </div>

      {/* Official source badge */}
      <GlassCard className="flex items-center gap-3 p-3 border-emerald-500/20 bg-emerald-500/5">
        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
        <p className="text-xs text-emerald-300">
          All disclosures sourced from EGX Official Website — authoritative regulatory filings. Trust score: 100%.
        </p>
      </GlassCard>

      {noData && (
        <GlassCard className="flex items-start gap-3 p-4 border-amber-500/20 bg-amber-500/5">
          <AlertCircle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-400">No disclosures collected yet</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Run <code className="font-mono bg-muted px-1 rounded text-xs">collect_egx_disclosures</code> to begin collecting official filings.
            </p>
          </div>
        </GlassCard>
      )}

      {/* Filter */}
      <div className="flex items-center gap-3">
        <input
          value={symbol}
          onChange={e => setSymbol(e.target.value)}
          placeholder="Filter by symbol (e.g. COMI)"
          className="rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 w-52"
        />
      </div>

      {/* Disclosures list */}
      <GlassCard>
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <FileText className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Disclosures</p>
            {disclosures && <span className="text-xs text-muted-foreground">({disclosures.total} total)</span>}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-4">{[...Array(5)].map((_, i) => <div key={i} className="h-14 rounded-lg shimmer" />)}</div>
        ) : disclosures?.items?.length ? (
          <div className="divide-y divide-border/30">
            {disclosures.items.map(disc => (
              <div key={disc.id} className="p-4 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                      <span className="font-mono text-xs font-bold text-primary border border-primary/30 bg-primary/10 rounded px-1.5 py-0.5">
                        {disc.symbol}
                      </span>
                      <EventTypeChip eventType={disc.eventType} />
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                        <CheckCircle2 className="h-2.5 w-2.5" />OFFICIAL
                      </span>
                      {disc.impactScore != null && disc.impactScore >= 70 && (
                        <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                          Impact {Math.round(disc.impactScore)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground line-clamp-2">{disc.title}</p>
                    {disc.summaryEn && <p className="text-xs text-muted-foreground mt-1 line-clamp-1">{disc.summaryEn}</p>}
                    <p className="text-[10px] text-muted-foreground/60 mt-1.5">
                      {new Date(disc.publishedAt).toLocaleString('en-EG', { dateStyle: 'medium', timeStyle: 'short' })}
                      {' · '}{disc.documentType}
                    </p>
                  </div>
                  {disc.documentUrl && (
                    <a href={disc.documentUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors shrink-0 mt-1">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <FileText className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No disclosures found.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">Disclosure collector runs every 10 minutes.</p>
          </div>
        )}
      </GlassCard>

      <p className="text-xs text-muted-foreground/50 text-center">
        This is decision-support analysis only, not financial advice. All investments involve risk.
      </p>
    </div>
  );
}
