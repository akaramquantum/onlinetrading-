'use client';

import * as React from 'react';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';

export function AppShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isMobile, setIsMobile] = React.useState(false);

  React.useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  React.useEffect(() => {
    if (!isMobile) setMobileOpen(false);
  }, [isMobile]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <Sidebar
        collapsed={collapsed}
        setCollapsed={setCollapsed}
        mobileOpen={mobileOpen}
        setMobileOpen={setMobileOpen}
      />
      <Topbar
        sidebarCollapsed={collapsed}
        isMobile={isMobile}
        onMenuClick={() => {
          if (isMobile) setMobileOpen(p => !p);
          else setCollapsed(p => !p);
        }}
      />
      <main
        className="pt-16 transition-all duration-300"
        style={{ paddingInlineStart: isMobile ? 0 : collapsed ? '72px' : '260px' }}
      >
        <div className="p-4 md:p-6">{children}</div>
      </main>
    </div>
  );
}
