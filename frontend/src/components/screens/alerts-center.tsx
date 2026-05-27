'use client';

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { GlassCard } from '@/components/shared/glass-card';
import { PageHeader } from '@/components/shared/page-header';
import {
  Bell, Plus, Trash2, CheckCheck, Activity,
  TrendingUp, BarChart2, FileText, Zap, AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import Link from 'next/link';

const RULE_TYPES = [
  { value: 'price_above',         label: 'Price Above',         icon: TrendingUp,  fields: ['threshold'] },
  { value: 'price_below',         label: 'Price Below',         icon: TrendingUp,  fields: ['threshold'] },
  { value: 'volume_spike',        label: 'Volume Spike',        icon: BarChart2,   fields: ['ratio'] },
  { value: 'rsi_oversold',        label: 'RSI Oversold',        icon: Activity,    fields: ['threshold'] },
  { value: 'rsi_overbought',      label: 'RSI Overbought',      icon: Activity,    fields: ['threshold'] },
  { value: 'ai_label_change',     label: 'AI Label Change',     icon: Zap,         fields: ['watch_labels'] },
  { value: 'disclosure_detected', label: 'Disclosure Detected', icon: FileText,    fields: [] },
];

const AI_LABELS = ['Strong Watch', 'Watch', 'Positive Momentum', 'Wait for Confirmation',
                   'Neutral', 'Negative Pressure', 'High Risk', 'Avoid for Now', 'Rumor Risk'];

function RuleTypeIcon({ ruleType }: { ruleType: string }) {
  const def = RULE_TYPES.find(r => r.value === ruleType);
  const Icon = def?.icon ?? Bell;
  return <Icon className="h-3.5 w-3.5" />;
}

export function AlertsCenter() {
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'inbox' | 'rules'>('inbox');
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: '', symbol: '', ruleType: 'price_above',
    threshold: '', ratio: '2.0', watchLabels: ['High Risk'],
  });

  const { data: stats } = useQuery({
    queryKey: ['alert-stats'],
    queryFn: api.alerts.stats,
    refetchInterval: 30_000,
  });

  const { data: inbox, isLoading: inboxLoading } = useQuery({
    queryKey: ['alert-inbox'],
    queryFn: () => api.alerts.inbox({ limit: 50 }),
    refetchInterval: 15_000,
    enabled: activeTab === 'inbox',
  });

  const { data: rules, isLoading: rulesLoading } = useQuery({
    queryKey: ['alert-rules'],
    queryFn: api.alerts.rules,
    enabled: activeTab === 'rules',
  });

  const markAllMut = useMutation({
    mutationFn: api.alerts.markAllRead,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-inbox'] }),
  });

  const createMut = useMutation({
    mutationFn: (data: Parameters<typeof api.alerts.createRule>[0]) => api.alerts.createRule(data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['alert-rules'] }); setShowCreate(false); },
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => api.alerts.deleteRule(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-rules'] }),
  });

  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      api.alerts.updateRule(id, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alert-rules'] }),
  });

  function buildConditions() {
    const rt = form.ruleType;
    if (rt === 'price_above' || rt === 'price_below' || rt === 'rsi_oversold' || rt === 'rsi_overbought') {
      return { threshold: parseFloat(form.threshold) || 0 };
    }
    if (rt === 'volume_spike') return { ratio: parseFloat(form.ratio) || 2.0 };
    if (rt === 'ai_label_change') return { watch_labels: form.watchLabels };
    return {};
  }

  function handleCreate() {
    if (!form.name || !form.symbol) return;
    createMut.mutate({
      name: form.name,
      symbol: form.symbol.toUpperCase(),
      ruleType: form.ruleType,
      conditions: buildConditions(),
    });
  }

  const selectedRuleDef = RULE_TYPES.find(r => r.value === form.ruleType);

  return (
    <div className="flex flex-col gap-6 p-6">
      <PageHeader
        icon={<Bell className="h-5 w-5" />}
        title="Alerts Center"
        subtitle="Notification rules and alert history"
        actions={
          <button
            onClick={() => { setShowCreate(true); setActiveTab('rules'); }}
            className="flex items-center gap-1.5 rounded-lg bg-primary/10 border border-primary/30 text-primary px-3 py-1.5 text-xs font-medium hover:bg-primary/20 transition-all"
          >
            <Plus className="h-3.5 w-3.5" /> New Rule
          </button>
        }
      />

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Active Rules',   value: stats?.activeRules  ?? '—', color: 'text-primary' },
          { label: 'Total Rules',    value: stats?.totalRules   ?? '—', color: 'text-muted-foreground' },
          { label: 'Unread Alerts',  value: stats?.unreadAlerts ?? '—', color: stats?.unreadAlerts ? 'text-amber-400' : 'text-muted-foreground' },
          { label: 'Total Alerts',   value: stats?.totalAlerts  ?? '—', color: 'text-muted-foreground' },
        ].map(s => (
          <GlassCard key={s.label} className="p-4">
            <p className="text-xs text-muted-foreground mb-1">{s.label}</p>
            <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
          </GlassCard>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 rounded-lg border border-border/50 bg-card/40 p-1 w-fit">
        {(['inbox', 'rules'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={cn(
              'rounded-md px-4 py-1.5 text-xs font-medium transition-all capitalize',
              activeTab === tab
                ? 'bg-primary/15 text-primary border border-primary/30'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {tab === 'inbox' ? `Inbox${stats?.unreadAlerts ? ` (${stats.unreadAlerts})` : ''}` : 'Rules'}
          </button>
        ))}
      </div>

      {/* Create Rule Form */}
      {showCreate && activeTab === 'rules' && (
        <GlassCard className="p-5">
          <p className="text-sm font-semibold mb-4">New Alert Rule</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs text-muted-foreground">Rule Name</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. COMI above 70"
                className="mt-1 w-full rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Symbol</label>
              <input value={form.symbol} onChange={e => setForm(f => ({ ...f, symbol: e.target.value.toUpperCase() }))}
                placeholder="COMI"
                className="mt-1 w-full rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm uppercase focus:outline-none focus:ring-1 focus:ring-primary/50" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Rule Type</label>
              <select value={form.ruleType} onChange={e => setForm(f => ({ ...f, ruleType: e.target.value }))}
                className="mt-1 w-full rounded-lg border border-border/60 bg-background/80 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50">
                {RULE_TYPES.map(rt => <option key={rt.value} value={rt.value}>{rt.label}</option>)}
              </select>
            </div>
            {selectedRuleDef?.fields.includes('threshold') && (
              <div>
                <label className="text-xs text-muted-foreground">
                  {form.ruleType.includes('price') ? 'Price Threshold (EGP)' : 'RSI Threshold'}
                </label>
                <input type="number" value={form.threshold} onChange={e => setForm(f => ({ ...f, threshold: e.target.value }))}
                  placeholder={form.ruleType.includes('rsi') ? '30' : '0.00'}
                  className="mt-1 w-full rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50" />
              </div>
            )}
            {selectedRuleDef?.fields.includes('ratio') && (
              <div>
                <label className="text-xs text-muted-foreground">Volume Ratio (e.g. 2.0 = 2× average)</label>
                <input type="number" value={form.ratio} onChange={e => setForm(f => ({ ...f, ratio: e.target.value }))}
                  step="0.5"
                  className="mt-1 w-full rounded-lg border border-border/60 bg-background/50 px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-primary/50" />
              </div>
            )}
            {selectedRuleDef?.fields.includes('watch_labels') && (
              <div className="sm:col-span-2">
                <label className="text-xs text-muted-foreground mb-1 block">Watch for these AI labels</label>
                <div className="flex flex-wrap gap-1.5">
                  {AI_LABELS.map(l => (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setForm(f => ({
                        ...f,
                        watchLabels: f.watchLabels.includes(l)
                          ? f.watchLabels.filter(x => x !== l)
                          : [...f.watchLabels, l],
                      }))}
                      className={cn(
                        'rounded-full border px-2.5 py-0.5 text-xs transition-all',
                        form.watchLabels.includes(l)
                          ? 'border-primary/50 bg-primary/10 text-primary'
                          : 'border-border/50 text-muted-foreground hover:border-primary/30',
                      )}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="flex items-center gap-2 mt-4">
            <button onClick={handleCreate} disabled={!form.name || !form.symbol || createMut.isPending}
              className="rounded-lg bg-primary px-4 py-2 text-xs font-medium text-white disabled:opacity-50">
              Create Rule
            </button>
            <button onClick={() => setShowCreate(false)} className="text-xs text-muted-foreground hover:text-foreground">
              Cancel
            </button>
          </div>
          <p className="mt-3 text-[10px] text-muted-foreground/60 flex items-center gap-1">
            <AlertTriangle className="h-3 w-3" />
            Alerts are decision-support notifications only. Not financial advice.
          </p>
        </GlassCard>
      )}

      {/* Inbox */}
      {activeTab === 'inbox' && (
        <GlassCard>
          <div className="flex items-center justify-between p-4 border-b border-border/50">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-primary" />
              <span className="text-sm font-semibold">Alert Inbox</span>
            </div>
            {(stats?.unreadAlerts ?? 0) > 0 && (
              <button onClick={() => markAllMut.mutate()}
                className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
                <CheckCheck className="h-3.5 w-3.5" /> Mark all read
              </button>
            )}
          </div>
          {inboxLoading ? (
            <div className="space-y-2 p-4">{[...Array(5)].map((_, i) => <div key={i} className="h-12 rounded shimmer" />)}</div>
          ) : !inbox?.length ? (
            <div className="p-12 text-center">
              <Bell className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No alerts yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {inbox.map(alert => (
                <div key={alert.id} className={cn('flex items-start gap-3 p-4 transition-colors hover:bg-white/[0.02]', !alert.readAt && 'bg-primary/[0.03]')}>
                  {!alert.readAt && <div className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0" />}
                  {alert.readAt && <div className="mt-1.5 h-2 w-2 shrink-0" />}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <RuleTypeIcon ruleType={alert.ruleType} />
                      <Link href={`/stocks/${alert.symbol}`} className="text-sm font-mono font-semibold text-primary hover:underline">
                        {alert.symbol}
                      </Link>
                      {alert.rule && <span className="text-xs text-muted-foreground">· {alert.rule.name}</span>}
                    </div>
                    {alert.triggerDetail && <p className="text-xs text-foreground/70">{alert.triggerDetail}</p>}
                    <p className="text-[10px] text-muted-foreground mt-0.5">
                      {new Date(alert.createdAt).toLocaleString('en-EG', { dateStyle: 'short', timeStyle: 'short' })}
                      {' · '}{alert.channel}
                      {' · '}<span className={cn(alert.status === 'sent' ? 'text-emerald-400' : 'text-red-400')}>{alert.status}</span>
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      {/* Rules */}
      {activeTab === 'rules' && (
        <GlassCard>
          <div className="flex items-center gap-2 p-4 border-b border-border/50">
            <Activity className="h-4 w-4 text-primary" />
            <span className="text-sm font-semibold">Alert Rules</span>
          </div>
          {rulesLoading ? (
            <div className="space-y-2 p-4">{[...Array(4)].map((_, i) => <div key={i} className="h-12 rounded shimmer" />)}</div>
          ) : !rules?.length ? (
            <div className="p-12 text-center">
              <Activity className="h-8 w-8 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-sm text-muted-foreground">No rules yet. Create one above.</p>
            </div>
          ) : (
            <div className="divide-y divide-border/30">
              {rules.map(rule => (
                <div key={rule.id} className="flex items-center gap-3 p-4 hover:bg-white/[0.02] transition-colors">
                  <div className={cn('h-2 w-2 rounded-full shrink-0', rule.isActive ? 'bg-emerald-500' : 'bg-muted-foreground/40')} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium truncate">{rule.name}</span>
                      {rule.symbol && (
                        <Link href={`/stocks/${rule.symbol}`} className="text-xs font-mono text-primary hover:underline">{rule.symbol}</Link>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground capitalize">
                      {rule.ruleType.replace(/_/g, ' ')}
                      {rule.lastTriggeredAt && ` · Last fired: ${new Date(rule.lastTriggeredAt).toLocaleDateString('en-EG')}`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => toggleMut.mutate({ id: rule.id, isActive: !rule.isActive })}
                      className={cn('rounded-full border px-2.5 py-0.5 text-[10px] font-medium transition-all',
                        rule.isActive
                          ? 'border-emerald-500/30 text-emerald-400 bg-emerald-400/10 hover:bg-emerald-400/20'
                          : 'border-border/50 text-muted-foreground hover:border-primary/30',
                      )}
                    >
                      {rule.isActive ? 'Active' : 'Paused'}
                    </button>
                    <button onClick={() => deleteMut.mutate(rule.id)} className="text-muted-foreground/40 hover:text-red-400 transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GlassCard>
      )}

      <p className="text-xs text-muted-foreground/50 text-center">
        Alerts are decision-support notifications only, not financial advice. All investments involve risk.
      </p>
    </div>
  );
}
