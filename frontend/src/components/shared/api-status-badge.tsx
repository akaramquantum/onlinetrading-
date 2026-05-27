'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

export function ApiStatusBadge() {
  const { data, isError, isFetching } = useQuery({
    queryKey: ['api-health'],
    queryFn: api.health.live,
    refetchInterval: 30_000,
    retry: 1,
  });

  const connected = !isError && !!data;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium',
        connected
          ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
          : 'border-red-500/20 bg-red-500/10 text-red-600 dark:text-red-400',
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', connected ? 'bg-emerald-400' : 'bg-red-400', isFetching && 'animate-pulse')} />
      {connected ? 'API Online' : 'API Offline'}
    </span>
  );
}
