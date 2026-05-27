'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Newspaper, ExternalLink, RefreshCw, Filter,
  TrendingUp, Clock, CheckCircle2, AlertCircle,
} from 'lucide-react';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { SentimentChip } from '@/components/shared/sentiment-chip';
import { TrustScoreBar } from '@/components/shared/trust-score-bar';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const SENTIMENT_FILTERS = ['all', 'positive', 'negative', 'neutral', 'mixed'];

export function NewsIntelligence() {
  const [sentiment, setSentiment] = React.useState('all');
  const [symbol, setSymbol] = React.useState('');
  const [debouncedSymbol, setDebouncedSymbol] = React.useState('');

  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSymbol(symbol.trim().toUpperCase()), 400);
    return () => clearTimeout(t);
  }, [symbol]);

  const { data: stats } = useQuery({
    queryKey: ['news-stats'],
    queryFn: api.news.stats,
    refetchInterval: 60_000,
  });

  const { data: newsData, isLoading, refetch } = useQuery({
    queryKey: ['news-list', sentiment, debouncedSymbol],
    queryFn: () => api.news.list({
      sentiment: sentiment !== 'all' ? sentiment : undefined,
      symbol: debouncedSymbol || undefined,
      limit: 50,
    }),
    refetchInterval: 60_000,
  });

  const { data: sources } = useQuery({
    queryKey: ['news-sources'],
    queryFn: api.news.sources,
    staleTime: 300_000,
  });

  const noData = !isLoading && (newsData?.total ?? 0) === 0 && !debouncedSymbol && sentiment === 'all';

  return (
    <div className="space-y-6 animate-fade-in">
      <PageHeader
        title="News Intelligence"
        subtitle="Automated financial news collection and analysis"
        icon={<Newspaper className="h-5 w-5" />}
        actions={
          <button onClick={() => refetch()} className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-card/60 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all">
            <RefreshCw className="h-3.5 w-3.5" />Refresh
          </button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Articles', value: stats?.total?.toLocaleString() ?? '—', icon: Newspaper, color: 'text-primary' },
          { label: 'Last 24h',       value: stats?.last24hCount?.toLocaleString() ?? '—', icon: Clock, color: 'text-blue-400' },
          { label: 'With Symbols',   value: stats?.withSymbols?.toLocaleString() ?? '—', icon: CheckCircle2, color: 'text-emerald-400' },
          { label: 'High Impact',    value: stats?.highImpact?.toLocaleString() ?? '—', icon: TrendingUp, color: 'text-amber-400' },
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

      {noData && (
        <GlassCard className="flex items-start gap-3 p-4 border-amber-500/20 bg-amber-500/5">
          <AlertCircle className="h-4 w-4 text-amber-400 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-medium text-amber-400">No news collected yet</p>
            <p className="text-xs text-muted-foreground mt-0.5">
              Run <code className="font-mono bg-muted px-1 rounded text-xs">collect_egx_news</code> Celery task to begin collecting news from RSS sources.
            </p>
          </div>
        </GlassCard>
      )}

      <div className="flex flex-col sm:flex-row gap-3">
        {/* Sentiment filter */}
        <div className="flex gap-1.5 flex-wrap">
          {SENTIMENT_FILTERS.map(s => (
            <button
              key={s}
              onClick={() => setSentiment(s)}
              className={cn(
                'rounded-lg border px-3 py-1.5 text-xs font-medium transition-all capitalize',
                sentiment === s
                  ? 'border-primary/40 bg-primary/15 text-primary'
                  : 'border-border/50 bg-card/40 text-muted-foreground hover:text-foreground',
              )}
            >
              {s === 'all' ? 'All Sentiment' : s}
            </button>
          ))}
        </div>
        {/* Symbol filter */}
        <input
          value={symbol}
          onChange={e => setSymbol(e.target.value)}
          placeholder="Filter by symbol (e.g. COMI)"
          className="rounded-lg border border-border/60 bg-background/50 px-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 w-48"
        />
      </div>

      {/* News list */}
      <GlassCard>
        <div className="flex items-center justify-between p-4 border-b border-border/50">
          <div className="flex items-center gap-2">
            <Newspaper className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">Articles</p>
            {newsData && <span className="text-xs text-muted-foreground">({newsData.total} total)</span>}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-4">{[...Array(6)].map((_, i) => <div key={i} className="h-16 rounded-lg shimmer" />)}</div>
        ) : newsData?.items?.length ? (
          <div className="divide-y divide-border/30">
            {newsData.items.map(article => (
              <div key={article.id} className="p-4 hover:bg-white/[0.02] transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {article.isOfficial && (
                        <span className="inline-flex items-center gap-1 rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-2.5 w-2.5" />OFFICIAL
                        </span>
                      )}
                      {article.symbolLinks?.slice(0, 3).map(sl => (
                        <span key={sl.symbol} className="rounded border border-primary/30 bg-primary/10 px-1.5 py-0.5 text-[10px] font-mono font-semibold text-primary">
                          {sl.symbol}
                        </span>
                      ))}
                      <SentimentChip sentiment={article.sentiment} />
                      {article.impactScore != null && article.impactScore >= 70 && (
                        <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-400">
                          Impact {Math.round(article.impactScore)}
                        </span>
                      )}
                    </div>
                    <p className="text-sm font-medium text-foreground line-clamp-2">{article.title}</p>
                    {article.summary && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{article.summary}</p>
                    )}
                    <div className="flex items-center gap-3 mt-2 flex-wrap">
                      <span className="text-[10px] text-muted-foreground/70">{article.source.name}</span>
                      <TrustScoreBar score={article.source.trustScore} />
                      <span className="text-[10px] text-muted-foreground/60">
                        {new Date(article.publishedAt).toLocaleString('en-EG', { dateStyle: 'short', timeStyle: 'short' })}
                      </span>
                    </div>
                  </div>
                  {article.sourceUrl && (
                    <a href={article.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors shrink-0 mt-1">
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-12 text-center">
            <Newspaper className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
            <p className="text-sm text-muted-foreground">No articles found.</p>
            <p className="text-xs text-muted-foreground/60 mt-1">News collectors run every 30 minutes.</p>
          </div>
        )}
      </GlassCard>

      {/* Sources panel */}
      {sources && sources.length > 0 && (
        <GlassCard>
          <div className="flex items-center gap-2 p-4 border-b border-border/50">
            <Filter className="h-4 w-4 text-primary" />
            <p className="text-sm font-semibold">News Sources</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-border/30">
            {sources.map(src => (
              <div key={src.id} className="p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm font-medium text-foreground">{src.name}</p>
                    <p className="text-[10px] text-muted-foreground uppercase mt-0.5">{src.sourceType} · {src.language.toUpperCase()}</p>
                  </div>
                  <span className={cn(
                    'rounded-full border px-2 py-0.5 text-[10px] font-medium',
                    src.enabled
                      ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                      : 'border-border bg-muted/20 text-muted-foreground',
                  )}>
                    {src.enabled ? 'Active' : 'Paused'}
                  </span>
                </div>
                <div className="mt-2">
                  <TrustScoreBar score={src.trustScore} />
                </div>
                {src.consecutiveFailures > 0 && (
                  <p className="text-[10px] text-red-400 mt-1">{src.consecutiveFailures} consecutive failures</p>
                )}
              </div>
            ))}
          </div>
        </GlassCard>
      )}

      <p className="text-xs text-muted-foreground/50 text-center">
        This is decision-support analysis only, not financial advice. All investments involve risk.
      </p>
    </div>
  );
}
