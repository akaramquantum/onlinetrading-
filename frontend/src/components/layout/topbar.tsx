'use client';

import * as React from 'react';
import { Menu, Sun, Moon, Monitor, Bell } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { useTheme } from 'next-themes';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { ApiStatusBadge } from '@/components/shared/api-status-badge';
import { api } from '@/lib/api';

const PAGE_TITLES: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/market': 'Market',
  '/hot-stocks': 'AI Hot Stocks',
  '/watchlist': 'Watchlist',
  '/news': 'News Intelligence',
  '/disclosures': 'Disclosures',
  '/social': 'Social Monitor',
  '/alerts': 'Alerts Center',
  '/operations': 'Operations Center',
  '/jobs': 'Background Jobs',
  '/audit': 'AI Audit',
  '/analytics': 'Analytics',
  '/users': 'Users',
  '/settings': 'Settings',
};

interface TopbarProps {
  sidebarCollapsed: boolean;
  isMobile?: boolean;
  onMenuClick: () => void;
}

export function Topbar({ sidebarCollapsed, isMobile = false, onMenuClick }: TopbarProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();
  const title = PAGE_TITLES[pathname] ?? 'EGX Intelligence';

  // Gate the theme icon on `mounted` so SSR + first client render match.
  // next-themes only knows the real theme after hydration; rendering the
  // resolved icon during SSR produces a hydration mismatch.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);

  const { data: unreadData } = useQuery({
    queryKey: ['alert-unread-count'],
    queryFn: api.alerts.unreadCount,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const unreadCount = unreadData?.count ?? 0;

  const nextTheme = theme === 'dark' ? 'light' : theme === 'light' ? 'system' : 'dark';
  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;

  return (
    <header
      className={cn(
        'fixed top-0 right-0 left-0 z-30 h-16 flex items-center gap-4 px-4',
        'border-b border-border/50 bg-background/80 backdrop-blur-xl',
        'transition-all duration-300',
      )}
      style={{ paddingInlineStart: isMobile ? '16px' : sidebarCollapsed ? '84px' : '276px' }}
    >
      <button
        className="md:hidden flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
        onClick={onMenuClick}
        aria-label="Toggle menu"
      >
        <Menu className="h-5 w-5" />
      </button>

      <h2 className="hidden sm:block text-sm font-semibold text-foreground/80 truncate">{title}</h2>

      <div className="flex-1" />

      <div className="flex items-center gap-1.5">
        <ApiStatusBadge />
        <div className="h-5 w-px bg-border mx-1" />
        {/* Notification bell */}
        <Link
          href="/alerts"
          className="relative flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label="Alerts"
        >
          <Bell className="h-4 w-4" />
          {unreadCount > 0 && (
            <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white leading-none">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>
        <button
          onClick={() => setTheme(nextTheme)}
          className="flex items-center justify-center h-9 w-9 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
          aria-label="Toggle theme"
          suppressHydrationWarning
        >
          {mounted ? <ThemeIcon className="h-4 w-4" /> : <span className="h-4 w-4" aria-hidden="true" />}
        </button>
        {/* User avatar placeholder */}
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/20 text-primary text-xs font-semibold">
          U
        </div>
      </div>
    </header>
  );
}
