'use client';

import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard, TrendingUp, Newspaper, FileText, Users2,
  Bell, Activity, Server, Shield, Settings, ChevronLeft,
  ChevronRight, Zap, BarChart2, Eye, Radio, Bot, Rss, FlaskConical,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const ITEM_BASE = 'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-200 w-full';
const ITEM_ACTIVE = 'bg-[hsl(var(--sidebar-accent)/0.15)] text-[hsl(var(--sidebar-accent))]';
const ITEM_INACTIVE = 'text-[hsl(var(--sidebar-muted))] hover:bg-white/5 hover:text-[hsl(var(--sidebar-fg))]';

const NAV_ITEMS = [
  { key: 'dashboard',   label: 'Dashboard',          labelAr: 'لوحة التحكم',     href: '/dashboard',    icon: LayoutDashboard },
  { key: 'market',      label: 'Market',             labelAr: 'السوق',           href: '/market',       icon: TrendingUp },
  { key: 'hot-stocks',  label: 'AI Hot Stocks',      labelAr: 'أسهم ساخنة',     href: '/hot-stocks',   icon: Zap },
  { key: 'watchlist',   label: 'Watchlist',          labelAr: 'قائمة المراقبة', href: '/watchlist',    icon: Eye },
  { key: 'news',        label: 'News Intelligence',  labelAr: 'ذكاء الأخبار',   href: '/news',         icon: Newspaper },
  { key: 'disclosures', label: 'Disclosures',        labelAr: 'الإفصاحات',       href: '/disclosures',  icon: FileText },
  { key: 'social',      label: 'Social Monitor',     labelAr: 'مراقبة التواصل', href: '/social',       icon: Radio },
  { key: 'alerts',      label: 'Alerts Center',      labelAr: 'مركز التنبيهات', href: '/alerts',       icon: Bell },
  { key: 'operations',  label: 'Operations',         labelAr: 'العمليات',        href: '/operations',   icon: Activity },
  { key: 'jobs',        label: 'Background Jobs',    labelAr: 'وظائف الخلفية',  href: '/jobs',         icon: Server },
  { key: 'agents',      label: 'Agent Ops',          labelAr: 'عمليات الوكلاء', href: '/agents',       icon: Bot },
  { key: 'scrapers',    label: 'Scraper Monitor',    labelAr: 'مراقبة الجلب',   href: '/scrapers',     icon: Rss },
  { key: 'audit',       label: 'AI Audit',           labelAr: 'تدقيق الذكاء',   href: '/audit',        icon: Shield },
  { key: 'backtesting', label: 'Backtesting',        labelAr: 'الاختبار التاريخي', href: '/backtesting', icon: FlaskConical },
  { key: 'analytics',   label: 'Analytics',          labelAr: 'التحليلات',       href: '/analytics',    icon: BarChart2 },
  { key: 'users',       label: 'Users',              labelAr: 'المستخدمون',      href: '/users',        icon: Users2 },
  { key: 'settings',    label: 'Settings',           labelAr: 'الإعدادات',       href: '/settings',     icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
  mobileOpen?: boolean;
  setMobileOpen?: (v: boolean) => void;
}

export function Sidebar({ collapsed, setCollapsed, mobileOpen = false, setMobileOpen }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 md:hidden"
          onClick={() => setMobileOpen?.(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex flex-col transition-all duration-300 ease-in-out',
          collapsed ? 'w-[68px]' : 'w-[260px]',
          mobileOpen ? 'translate-x-0' : 'max-md:-translate-x-full',
          'bg-[hsl(var(--sidebar-bg))] border-r border-[hsl(var(--sidebar-border))]',
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center px-4 border-b border-[hsl(var(--sidebar-border))] shrink-0">
          <div className={cn('flex items-center gap-2.5 overflow-hidden', collapsed && 'justify-center w-full')}>
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-neon-sm shrink-0">
              <TrendingUp className="h-4 w-4 text-white" />
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-bold text-white leading-none truncate">EGX Intelligence</p>
                <p className="text-xs text-[hsl(var(--sidebar-muted))] leading-none mt-0.5">Decision Portal</p>
              </div>
            )}
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-3 px-2 space-y-0.5 scrollbar-thin">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);

            if (collapsed) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  title={item.label}
                  className={cn(
                    'flex items-center justify-center h-10 w-10 mx-auto rounded-lg transition-all duration-200',
                    active ? ITEM_ACTIVE : ITEM_INACTIVE,
                  )}
                >
                  <Icon className="h-5 w-5 shrink-0" />
                </Link>
              );
            }

            return (
              <Link
                key={item.key}
                href={item.href}
                className={cn(ITEM_BASE, active ? ITEM_ACTIVE : ITEM_INACTIVE)}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="p-2 border-t border-[hsl(var(--sidebar-border))] shrink-0">
          <p className={cn('text-[10px] text-[hsl(var(--sidebar-muted))] px-2 mb-1 truncate', collapsed && 'hidden')}>
            Decision-support only. Not financial advice.
          </p>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="w-full flex items-center justify-center h-9 rounded-lg transition-colors text-[hsl(var(--sidebar-muted))] hover:bg-white/5 hover:text-[hsl(var(--sidebar-fg))]"
            aria-label="Toggle sidebar"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        </div>
      </aside>
    </>
  );
}
