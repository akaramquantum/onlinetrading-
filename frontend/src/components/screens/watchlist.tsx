'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import { Eye, Plus, Trash2, X, Search, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

export function WatchlistPage() {
  const qc = useQueryClient();
  const [newName, setNewName] = useState('');
  const [newSymbol, setNewSymbol] = useState<Record<string, string>>({});
  const [creating, setCreating] = useState(false);

  const { data: watchlists, isLoading } = useQuery({
    queryKey: ['watchlists'],
    queryFn: api.watchlists.list,
    staleTime: 30_000,
  });

  const createMut = useMutation({
    mutationFn: (name: string) => api.watchlists.create(name),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['watchlists'] }); setNewName(''); setCreating(false); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.watchlists.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['watchlists'] }),
  });

  const addSymbolMut = useMutation({
    mutationFn: ({ id, symbol }: { id: string; symbol: string }) => api.watchlists.addSymbol(id, symbol),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['watchlists'] }),
  });

  const removeSymbolMut = useMutation({
    mutationFn: ({ id, symbol }: { id: string; symbol: string }) => api.watchlists.removeSymbol(id, symbol),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['watchlists'] }),
  });

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        icon={<Eye className="h-5 w-5" />}
        title="Watchlists"
        subtitle="Track symbols and monitor AI signals"
        actions={
          <button
            onClick={() => setCreating(true)}
            className="flex items-center gap-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition-all"
          >
            <Plus className="h-3.5 w-3.5" /> New Watchlist
          </button>
        }
      />

      {/* Create form */}
      {creating && (
        <GlassCard className="p-4">
          <div className="flex items-center gap-3">
            <input
              autoFocus
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && newName.trim()) createMut.mutate(newName.trim()); if (e.key === 'Escape') setCreating(false); }}
              placeholder="Watchlist name…"
              className="flex-1 rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
            <button
              onClick={() => newName.trim() && createMut.mutate(newName.trim())}
              disabled={!newName.trim() || createMut.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-white disabled:opacity-50"
            >
              Create
            </button>
            <button onClick={() => setCreating(false)} className="text-muted-foreground hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>
        </GlassCard>
      )}

      {/* Watchlists */}
      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <div key={i} className="h-40 rounded-2xl shimmer" />)}
        </div>
      ) : watchlists?.length === 0 ? (
        <GlassCard className="p-12 text-center">
          <Star className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-sm text-muted-foreground">No watchlists yet.</p>
          <p className="text-xs text-muted-foreground/60 mt-1">Create one to start tracking symbols.</p>
        </GlassCard>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {watchlists?.map(wl => (
            <GlassCard key={wl.id} className="p-5">
              {/* Header */}
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Star className="h-4 w-4 text-amber-400" />
                  <span className="text-sm font-semibold text-foreground">{wl.name}</span>
                  <span className="text-xs text-muted-foreground">({wl.symbols.length})</span>
                </div>
                <button
                  onClick={() => deleteMut.mutate(wl.id)}
                  className="text-muted-foreground/40 hover:text-red-400 transition-colors"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              {/* Symbols */}
              <div className="flex flex-wrap gap-2 mb-4 min-h-[32px]">
                {wl.symbols.length === 0 && (
                  <span className="text-xs text-muted-foreground/50">No symbols yet</span>
                )}
                {wl.symbols.map(sym => (
                  <div key={sym} className="flex items-center gap-1 rounded-full border border-primary/30 bg-primary/10 pl-2.5 pr-1.5 py-0.5">
                    <Link href={`/stocks/${sym}`} className="text-xs font-mono font-semibold text-primary hover:underline">
                      {sym}
                    </Link>
                    <button
                      onClick={() => removeSymbolMut.mutate({ id: wl.id, symbol: sym })}
                      className="text-primary/50 hover:text-red-400 transition-colors ml-0.5"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add symbol */}
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-muted-foreground" />
                  <input
                    value={newSymbol[wl.id] ?? ''}
                    onChange={e => setNewSymbol(s => ({ ...s, [wl.id]: e.target.value.toUpperCase() }))}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && newSymbol[wl.id]?.trim()) {
                        addSymbolMut.mutate({ id: wl.id, symbol: newSymbol[wl.id].trim() });
                        setNewSymbol(s => ({ ...s, [wl.id]: '' }));
                      }
                    }}
                    placeholder="Add symbol…"
                    className="w-full pl-7 pr-3 py-1.5 text-xs rounded-lg border border-border/60 bg-background/50 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 uppercase"
                  />
                </div>
                <button
                  onClick={() => {
                    if (newSymbol[wl.id]?.trim()) {
                      addSymbolMut.mutate({ id: wl.id, symbol: newSymbol[wl.id].trim() });
                      setNewSymbol(s => ({ ...s, [wl.id]: '' }));
                    }
                  }}
                  className="rounded-lg border border-primary/30 bg-primary/10 text-primary px-3 py-1.5 text-xs hover:bg-primary/20 transition-all"
                >
                  Add
                </button>
              </div>
            </GlassCard>
          ))}
        </div>
      )}
    </div>
  );
}
