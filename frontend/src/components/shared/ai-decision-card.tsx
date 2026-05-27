'use client';

import { cn } from '@/lib/utils';
import { Shield, AlertTriangle, Clock, Users, Zap } from 'lucide-react';

const LABEL_STYLE: Record<string, { bg: string; text: string; border: string; dot: string }> = {
  'Strong Watch':         { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30', dot: 'bg-emerald-500' },
  'Watch':                { bg: 'bg-green-500/10',   text: 'text-green-400',   border: 'border-green-500/30',   dot: 'bg-green-500'   },
  'Positive Momentum':    { bg: 'bg-cyan-500/10',    text: 'text-cyan-400',    border: 'border-cyan-500/30',    dot: 'bg-cyan-500'    },
  'Wait for Confirmation':{ bg: 'bg-amber-500/10',   text: 'text-amber-400',   border: 'border-amber-500/30',   dot: 'bg-amber-500'   },
  'Neutral':              { bg: 'bg-slate-500/10',   text: 'text-slate-400',   border: 'border-slate-500/30',   dot: 'bg-slate-500'   },
  'Negative Pressure':    { bg: 'bg-orange-500/10',  text: 'text-orange-400',  border: 'border-orange-500/30',  dot: 'bg-orange-500'  },
  'High Risk':            { bg: 'bg-red-500/10',     text: 'text-red-400',     border: 'border-red-500/30',     dot: 'bg-red-500'     },
  'Avoid for Now':        { bg: 'bg-red-600/10',     text: 'text-red-500',     border: 'border-red-600/30',     dot: 'bg-red-600'     },
  'Rumor Risk':           { bg: 'bg-purple-500/10',  text: 'text-purple-400',  border: 'border-purple-500/30',  dot: 'bg-purple-500'  },
  'Data Insufficient':    { bg: 'bg-muted/20',       text: 'text-muted-foreground', border: 'border-border',   dot: 'bg-muted-foreground' },
};

function ScoreArc({ score, color }: { score: number; color: string }) {
  const r = 38;
  const circumference = Math.PI * r; // half circle
  const dash = (score / 100) * circumference;
  return (
    <svg width="100" height="56" viewBox="0 0 100 56" className="overflow-visible">
      <path d="M 10 50 A 40 40 0 0 1 90 50" fill="none" stroke="#1e293b" strokeWidth="8" strokeLinecap="round" />
      <path
        d="M 10 50 A 40 40 0 0 1 90 50"
        fill="none"
        stroke="currentColor"
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={`${dash} ${circumference}`}
        className={color}
      />
      <text x="50" y="44" textAnchor="middle" className="fill-current text-foreground" fontSize="14" fontWeight="700">
        {score.toFixed(0)}
      </text>
    </svg>
  );
}

interface AiDecisionCardProps {
  analysis: {
    finalLabel: string | null;
    finalScore: number | null;
    confidenceScore: number | null;
    riskScore: number | null;
    summaryEn: string | null;
    reasons: string[];
    warnings: string[];
    monitorConditions: string[];
    disclaimer: string;
    createdAt: string;
    agentsRun: number;
    agentOutputs?: Array<{
      agentName: string; status: string; signalLabel: string | null; durationMs: number | null;
    }>;
  };
  compact?: boolean;
}

export function AiDecisionCard({ analysis, compact = false }: AiDecisionCardProps) {
  const label = analysis.finalLabel ?? 'Data Insufficient';
  const style = LABEL_STYLE[label] ?? LABEL_STYLE['Data Insufficient'];
  const score = analysis.finalScore ?? 50;
  const confidence = analysis.confidenceScore ?? 0;
  const risk = analysis.riskScore ?? 0.5;

  return (
    <div className={cn('rounded-2xl border bg-card/80 backdrop-blur-xl', style.border, style.bg)}>
      {/* Header */}
      <div className="flex items-center justify-between p-5 border-b border-border/30">
        <div className="flex items-center gap-2">
          <Zap className={cn('h-4 w-4', style.text)} />
          <span className="text-sm font-semibold text-foreground">AI Analysis</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Clock className="h-3 w-3" />
          {new Date(analysis.createdAt).toLocaleString('en-EG', { dateStyle: 'short', timeStyle: 'short' })}
        </div>
      </div>

      <div className="p-5 space-y-5">
        {/* Label + Score */}
        <div className="flex items-center gap-4">
          <div className="flex-1">
            <div className={cn('inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-bold', style.border, style.bg, style.text)}>
              <span className={cn('h-2 w-2 rounded-full', style.dot)} />
              {label}
            </div>
          </div>
          <div className="text-right">
            <ScoreArc score={score} color={style.text} />
          </div>
        </div>

        {/* Confidence + Risk meters */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Confidence</span>
              <span className="text-xs font-medium text-emerald-400">{(confidence * 100).toFixed(0)}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted/50">
              <div className="h-1.5 rounded-full bg-emerald-500" style={{ width: `${confidence * 100}%` }} />
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs text-muted-foreground">Risk</span>
              <span className={cn('text-xs font-medium', risk > 0.6 ? 'text-red-400' : risk > 0.4 ? 'text-amber-400' : 'text-emerald-400')}>
                {(risk * 100).toFixed(0)}%
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-muted/50">
              <div
                className={cn('h-1.5 rounded-full', risk > 0.6 ? 'bg-red-500' : risk > 0.4 ? 'bg-amber-500' : 'bg-emerald-500')}
                style={{ width: `${risk * 100}%` }}
              />
            </div>
          </div>
        </div>

        {/* Summary */}
        {analysis.summaryEn && (
          <p className="text-sm text-foreground/80 leading-relaxed">{analysis.summaryEn}</p>
        )}

        {/* Reasons */}
        {!compact && analysis.reasons?.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Key Signals</p>
            {analysis.reasons.slice(0, 4).map((r, i) => (
              <div key={i} className="flex gap-2 text-xs text-foreground/70">
                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/60" />
                {r}
              </div>
            ))}
          </div>
        )}

        {/* Warnings */}
        {analysis.warnings?.length > 0 && (
          <div className="flex items-start gap-2 rounded-lg bg-amber-500/10 border border-amber-500/20 p-3">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400 mt-0.5 shrink-0" />
            <div className="text-xs text-amber-400/90 space-y-0.5">
              {analysis.warnings.map((w, i) => <p key={i}>{w}</p>)}
            </div>
          </div>
        )}

        {/* Monitor conditions */}
        {!compact && analysis.monitorConditions?.length > 0 && (
          <div className="space-y-1">
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Monitor</p>
            {analysis.monitorConditions.map((c, i) => (
              <div key={i} className="flex gap-2 text-xs text-muted-foreground">
                <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-cyan-400/60" />
                {c}
              </div>
            ))}
          </div>
        )}

        {/* Agent pills */}
        {!compact && analysis.agentOutputs && (
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Agents</p>
            <div className="flex flex-wrap gap-1.5">
              {analysis.agentOutputs.map(ao => {
                const aStyle = LABEL_STYLE[ao.signalLabel ?? 'Data Insufficient'] ?? LABEL_STYLE['Data Insufficient'];
                return (
                  <span
                    key={ao.agentName}
                    className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]', aStyle.border, aStyle.bg, aStyle.text)}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', aStyle.dot)} />
                    {ao.agentName.replace('_agent', '').replace(/_/g, ' ')}
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {/* Agents run count */}
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Users className="h-3.5 w-3.5" />
          {analysis.agentsRun} agents ran
        </div>
      </div>

      {/* Disclaimer */}
      <div className="border-t border-border/30 px-5 py-3">
        <p className="text-[10px] text-muted-foreground/60 flex items-start gap-1.5">
          <Shield className="h-3 w-3 mt-0.5 shrink-0" />
          {analysis.disclaimer}
        </p>
      </div>
    </div>
  );
}
