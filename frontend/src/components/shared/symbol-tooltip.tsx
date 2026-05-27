'use client';

import * as React from 'react';
import * as Tooltip from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

interface SymbolTooltipProps {
  symbol: string;
  nameEn?: string | null;
  nameAr?: string | null;
  sector?: string | null;
  /** Extra rows rendered under the names (e.g. "RSI 72 · Overbought"). */
  extra?: React.ReactNode;
  children: React.ReactNode;
  /** When true, the tooltip is anchored as block-level (use for table rows). */
  asChild?: boolean;
  side?: 'top' | 'right' | 'bottom' | 'left';
  align?: 'start' | 'center' | 'end';
  className?: string;
}

/**
 * Rich hover popup used across the trading-terminal UI.
 * Designed to look unmistakably like a floating overlay (not part of the
 * underlying row): heavy shadow, accent stripe on the left, prominent
 * border, blurred backdrop.
 */
export function SymbolTooltip({
  symbol,
  nameEn,
  nameAr,
  sector,
  extra,
  children,
  asChild = true,
  side = 'right',
  align = 'start',
  className,
}: SymbolTooltipProps) {
  return (
    <Tooltip.Root delayDuration={150}>
      <Tooltip.Trigger asChild={asChild} className={className}>
        {children}
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content
          side={side}
          align={align}
          sideOffset={10}
          collisionPadding={16}
          avoidCollisions
          className={cn(
            'z-[100] w-[280px] overflow-hidden rounded-xl',
            // Floating-card look: strong drop shadow + ring
            'shadow-2xl shadow-black/60 ring-1 ring-black/20',
            // Strong opaque dark background — never blends with the underlying list
            'border border-primary/40 bg-[#0f172a] backdrop-blur-xl',
            // Animation
            'data-[state=delayed-open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=delayed-open]:fade-in-0',
            'data-[side=top]:slide-in-from-bottom-1',
            'data-[side=bottom]:slide-in-from-top-1',
            'data-[side=left]:slide-in-from-right-1',
            'data-[side=right]:slide-in-from-left-1',
          )}
        >
          {/* Accent vertical bar on the left */}
          <div className="flex">
            <div className="w-1 self-stretch bg-gradient-to-b from-primary via-primary/80 to-primary/40" />
            <div className="flex-1 p-3">
              {/* Header: symbol + sector chip */}
              <div className="flex items-center justify-between gap-3 mb-2">
                <span className="font-mono text-base font-bold text-primary tracking-wider">
                  {symbol}
                </span>
                {sector && (
                  <span className="text-[9px] font-semibold text-muted-foreground uppercase tracking-widest px-1.5 py-0.5 rounded bg-muted/30 border border-border/30">
                    {sector}
                  </span>
                )}
              </div>

              {/* English name */}
              {nameEn && (
                <p className="text-sm font-semibold text-foreground leading-snug">
                  {nameEn}
                </p>
              )}

              {/* Arabic name */}
              {nameAr && (
                <p
                  className="text-sm text-muted-foreground leading-snug mt-1"
                  dir="rtl"
                  style={{ fontFamily: '"Cairo", "Tajawal", system-ui, sans-serif' }}
                >
                  {nameAr}
                </p>
              )}

              {/* Extra metric line(s) */}
              {extra && (
                <div className="text-[11px] text-muted-foreground mt-2 pt-2 border-t border-border/40 tabular-nums">
                  {extra}
                </div>
              )}
            </div>
          </div>
          <Tooltip.Arrow className="fill-primary/40" width={10} height={6} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

/**
 * Global TooltipProvider — wrap any page that uses SymbolTooltip in this.
 * delayDuration: how long before the tooltip first appears (150ms = snappy).
 * skipDelayDuration: when moving between adjacent triggers, the second one
 * opens instantly so the user can scan many symbols quickly.
 */
export function SymbolTooltipProvider({ children }: { children: React.ReactNode }) {
  return (
    <Tooltip.Provider delayDuration={150} skipDelayDuration={400}>
      {children}
    </Tooltip.Provider>
  );
}
