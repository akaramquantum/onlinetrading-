import * as React from 'react';
import { cn } from '@/lib/utils';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  neon?: boolean;
  gradient?: boolean;
}

export function GlassCard({ className, neon = false, gradient = false, children, ...props }: GlassCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-border/50 bg-card/80 backdrop-blur-xl shadow-card',
        neon && 'border-primary/30 shadow-neon-sm',
        gradient && 'bg-gradient-to-br from-card/90 to-card/60',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
