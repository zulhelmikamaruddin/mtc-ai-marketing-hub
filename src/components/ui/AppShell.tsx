'use client';

import React from 'react';
import { NavIcon } from './Icons';

export interface BottomNavItem {
  id: string;
  label: string;
  badge?: number;
}

interface AppShellProps {
  envBadge?: string;
  statusRight?: string;
  subHeader?: React.ReactNode;
  toast?: { msg: string; type: 'success' | 'warning' | 'error' } | null;
  navItems: BottomNavItem[];
  activeTab: string;
  activeAccent?: 'violet' | 'mint';
  onTabChange: (id: string) => void;
  modal?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  envBadge = 'STAGING • PHASE 1',
  statusRight = 'MYT',
  subHeader,
  toast,
  navItems,
  activeTab,
  activeAccent = 'violet',
  onTabChange,
  modal,
  children,
}: AppShellProps) {
  return (
    <div className="outer-stage">
      <div className="app-shell">
        <div className="glow-top" />
        <div className="glow-bottom" />

        <div className="device-status-bar">
          <span>MTC HUB</span>
          <span className="demo-pill">{envBadge}</span>
          <span style={{ color: 'var(--mint-soft)' }}>{statusRight}</span>
        </div>

        {toast && (
          <div className={`toast-banner ${toast.type}`} role="status" aria-live="polite">
            <span>✨</span>
            <span>{toast.msg}</span>
          </div>
        )}

        {subHeader && <div className="sub-header">{subHeader}</div>}

        <main className="main-scroll">{children}</main>

        <nav className="bottom-nav" aria-label="Navigasi Utama">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const activeCls = isActive
              ? activeAccent === 'mint'
                ? 'active-mint'
                : 'active-violet'
              : '';
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-btn ${activeCls}`}
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
              >
                <div className="nav-btn-icon">
                  <NavIcon id={item.id} />
                  {item.badge && item.badge > 0 ? (
                    <span className="nav-badge">{item.badge}</span>
                  ) : null}
                </div>
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {modal}
      </div>
    </div>
  );
}
