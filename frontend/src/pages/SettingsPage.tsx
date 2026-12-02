import React, { useCallback, useEffect, useState } from 'react';
import {
  Database,
  Moon,
  RefreshCw,
  Save,
  Sun,
  Trash2,
  Zap,
} from 'lucide-react';
import { api } from '@/services/api';
import { ProcessingRules, ToastMessage } from '@/types';
import { Theme } from '@/hooks/useTheme';
import { ConnectionStatus } from '@/hooks/useStreamSocket';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { ConnectionBadge } from '@/components/StatusBadge';
import { formatNumber } from '@/lib/utils';

interface SettingsPageProps {
  theme: Theme;
  onToggleTheme: () => void;
  rules: ProcessingRules | null;
  onUpdateRules: (partial: Partial<ProcessingRules>) => Promise<ProcessingRules>;
  maxFeedSize: number;
  onChangeMaxFeedSize: (size: number) => void;
  connectionStatus: ConnectionStatus;
  onAddToast: (toast: Omit<ToastMessage, 'id'>) => void;
  onRefreshAll: () => Promise<void>;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  theme,
  onToggleTheme,
  rules,
  onUpdateRules,
  maxFeedSize,
  onChangeMaxFeedSize,
  connectionStatus,
  onAddToast,
  onRefreshAll,
}) => {
  const [intervalMin, setIntervalMin] = useState(500);
  const [intervalMax, setIntervalMax] = useState(1000);
  const [diagnostics, setDiagnostics] = useState<{
    database: { dbPath: string; totalRows: number; sizeBytes: number };
  } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (rules) {
      setIntervalMin(rules.intervalMinMs);
      setIntervalMax(rules.intervalMaxMs);
    }
  }, [rules]);

  const loadDiagnostics = useCallback(async () => {
    try {
      const res = await api.getDiagnostics();
      setDiagnostics({ database: res.database });
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadDiagnostics();
  }, [loadDiagnostics]);

  const handleSaveGeneratorConfig = async () => {
    setBusy(true);
    try {
      await onUpdateRules({
        intervalMinMs: Math.max(100, intervalMin),
        intervalMaxMs: Math.max(intervalMin, intervalMax),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetDatabase = async (reseed: boolean) => {
    setBusy(true);
    try {
      const res = await api.resetDatabase(reseed);
      await onRefreshAll();
      await loadDiagnostics();
      onAddToast({
        title: reseed ? 'Database Reset & Reseeded' : 'Database Cleared',
        description: `Removed ${res.deletedRows} rows${reseed ? `, seeded ${res.seededRows} sample events` : ''}.`,
        variant: 'info',
      });
    } catch (err) {
      onAddToast({
        title: 'Reset Failed',
        description: String(err),
        variant: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Appearance */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Appearance &amp; Workspace Preferences</CardTitle>
          <CardDescription>
            Customize dashboard theme and live stream buffer behavior
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between rounded-xl border bg-secondary/30 p-4">
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Moon className="h-5 w-5 text-violet-400" />
              ) : (
                <Sun className="h-5 w-5 text-amber-400" />
              )}
              <div>
                <p className="text-sm font-medium">Dark Mode Theme</p>
                <p className="text-xs text-muted-foreground">
                  Currently using {theme === 'dark' ? 'Dark SaaS' : 'Light'} theme
                </p>
              </div>
            </div>
            <Switch checked={theme === 'dark'} onCheckedChange={onToggleTheme} />
          </div>

          <div className="flex flex-col justify-between gap-3 rounded-xl border bg-secondary/30 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium">Live Feed Buffer Size</p>
              <p className="text-xs text-muted-foreground">
                Maximum rows retained in the Live Stream UI table
              </p>
            </div>
            <div className="flex items-center gap-2">
              {[50, 100, 200].map((size) => (
                <button
                  key={size}
                  onClick={() => onChangeMaxFeedSize(size)}
                  className={`rounded-lg px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                    maxFeedSize === size
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-background border text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {size} rows
                </button>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Event Generator Speed */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-emerald-400" />
              <CardTitle className="text-base">Real-Time Event Generator Cadence</CardTitle>
            </div>
            <CardDescription>
              Configure randomized emission interval (default 500–1000ms)
            </CardDescription>
          </div>
          <Button size="sm" onClick={handleSaveGeneratorConfig} disabled={busy}>
            <Save className="h-3.5 w-3.5" />
            Save Cadence
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Minimum Interval (ms)
            </label>
            <Input
              type="number"
              min={100}
              max={10000}
              value={intervalMin}
              onChange={(e) => setIntervalMin(Number(e.target.value) || 500)}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-muted-foreground">
              Maximum Interval (ms)
            </label>
            <Input
              type="number"
              min={100}
              max={15000}
              value={intervalMax}
              onChange={(e) => setIntervalMax(Number(e.target.value) || 1000)}
            />
          </div>
        </CardContent>
      </Card>

      {/* Database & System Diagnostics */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <div className="flex items-center gap-2">
              <Database className="h-4 w-4 text-blue-400" />
              <CardTitle className="text-base">SQLite Persistence &amp; Diagnostics</CardTitle>
            </div>
            <CardDescription>
              Inspect database storage metrics and manage sample telemetry
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <ConnectionBadge status={connectionStatus} />
            <Button size="sm" variant="outline" onClick={loadDiagnostics}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border bg-secondary/30 p-3.5">
              <p className="text-[11px] uppercase text-muted-foreground">Stored Rows</p>
              <p className="mt-1 font-mono text-lg font-bold">
                {diagnostics ? formatNumber(diagnostics.database.totalRows) : '—'}
              </p>
            </div>
            <div className="rounded-xl border bg-secondary/30 p-3.5">
              <p className="text-[11px] uppercase text-muted-foreground">Database Size</p>
              <p className="mt-1 font-mono text-lg font-bold">
                {diagnostics
                  ? `${(diagnostics.database.sizeBytes / 1024).toFixed(1)} KB`
                  : '—'}
              </p>
            </div>
            <div className="rounded-xl border bg-secondary/30 p-3.5">
              <p className="text-[11px] uppercase text-muted-foreground">Storage Path</p>
              <p className="mt-1 truncate font-mono text-xs text-muted-foreground" title={diagnostics?.database.dbPath}>
                {diagnostics?.database.dbPath ?? '—'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 border-t pt-4">
            <Button
              size="sm"
              variant="outline"
              disabled={busy}
              onClick={() => handleResetDatabase(true)}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reset &amp; Reseed Sample Data
            </Button>
            <Button
              size="sm"
              variant="destructive"
              disabled={busy}
              onClick={() => handleResetDatabase(false)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Wipe All Events
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
