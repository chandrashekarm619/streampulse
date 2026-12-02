import React, { useState } from 'react';
import {
  Activity,
  BarChart3,
  Cpu,
  Database,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  Moon,
  Pause,
  Play,
  Radio,
  Search,
  Settings,
  Sun,
  WifiOff,
  X,
} from 'lucide-react';
import { NavTab, StreamState } from '@/types';
import { ConnectionStatus } from '@/hooks/useStreamSocket';
import { Theme } from '@/hooks/useTheme';
import { ConnectionBadge, StreamStateBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface DashboardLayoutProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  theme: Theme;
  onToggleTheme: () => void;
  streamState: StreamState;
  connectionStatus: ConnectionStatus;
  onStartStream: () => void;
  onPauseStream: () => void;
  onResumeStream: () => void;
  actionLoading: boolean;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string; icon: React.ElementType }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'live-stream', label: 'Live Stream', icon: Radio },
  { id: 'stream-processing', label: 'Stream Processing', icon: Cpu },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'event-explorer', label: 'Event Explorer', icon: Search },
  { id: 'historical-reports', label: 'Historical Reports', icon: FileSpreadsheet },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  streamState,
  connectionStatus,
  onStartStream,
  onPauseStream,
  onResumeStream,
  actionLoading,
  children,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const currentItem = NAV_ITEMS.find((i) => i.id === activeTab) ?? NAV_ITEMS[0];

  const handleNav = (id: NavTab) => {
    onSelectTab(id);
    setMobileOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 via-blue-500 to-violet-600 text-white shadow-md shadow-emerald-500/20">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="text-base font-bold tracking-tight">StreamPulse</span>
            <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
              Real-Time Engine
            </p>
          </div>
        </div>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-md p-1 text-muted-foreground hover:text-foreground lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Nav links */}
      <nav className="flex-1 space-y-1 p-3 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3.5 py-2.5 text-sm font-medium transition-all',
                active
                  ? 'bg-emerald-500/15 text-emerald-400 shadow-sm ring-1 ring-emerald-500/30'
                  : 'text-muted-foreground hover:bg-secondary/70 hover:text-foreground'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0',
                  active ? 'text-emerald-400' : 'text-muted-foreground'
                )}
              />
              <span>{item.label}</span>
              {item.id === 'live-stream' && streamState === 'running' && (
                <span className="ml-auto h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>

      {/* Sidebar footer */}
      <div className="border-t p-4">
        <div className="rounded-xl border bg-secondary/40 p-3 text-xs">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium text-foreground">
              <Database className="h-3.5 w-3.5 text-blue-400" />
              SQLite Store
            </span>
            <span className="text-[10px] font-mono text-emerald-400">WAL Ready</span>
          </div>
          <p className="mt-1.5 text-[11px] text-muted-foreground">
            Node.js stream pipeline + Socket.IO real-time telemetry
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r bg-card/70 backdrop-blur-md lg:block">
        <div className="sticky top-0 h-screen">
          <SidebarContent />
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 border-r bg-card">
            <SidebarContent />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex flex-1 flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b bg-background/85 px-4 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border p-2 text-muted-foreground hover:bg-secondary hover:text-foreground lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold sm:text-lg">
                {currentItem.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <div className="hidden sm:flex items-center gap-2">
              <ConnectionBadge status={connectionStatus} />
              <StreamStateBadge state={streamState} />
            </div>

            {streamState === 'running' ? (
              <Button
                size="sm"
                variant="outline"
                onClick={onPauseStream}
                disabled={actionLoading}
              >
                <Pause className="h-3.5 w-3.5 text-amber-400" />
                <span className="hidden md:inline">Pause</span>
              </Button>
            ) : streamState === 'paused' ? (
              <Button
                size="sm"
                variant="default"
                onClick={onResumeStream}
                disabled={actionLoading}
              >
                <Play className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Resume</span>
              </Button>
            ) : (
              <Button
                size="sm"
                variant="default"
                onClick={onStartStream}
                disabled={actionLoading}
              >
                <Play className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Start Stream</span>
              </Button>
            )}

            <Button
              size="icon"
              variant="outline"
              onClick={onToggleTheme}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" />
              ) : (
                <Moon className="h-4 w-4 text-violet-500" />
              )}
            </Button>
          </div>
        </header>

        {/* Disconnection Alert */}
        {connectionStatus === 'disconnected' && (
          <div className="flex items-center justify-between gap-3 border-b border-rose-500/30 bg-rose-500/10 px-6 py-2.5 text-xs text-rose-300">
            <div className="flex items-center gap-2">
              <WifiOff className="h-4 w-4 shrink-0 text-rose-400" />
              <span>
                Backend WebSocket connection lost. Attempting automatic reconnection...
              </span>
            </div>
          </div>
        )}

        {/* Page Body */}
        <main className="flex-1 p-4 sm:p-6">
          <div className="mx-auto max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
};
