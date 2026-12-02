import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  RefreshCw,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { api } from '@/services/api';
import { AnalyticsWindow, WindowAnalyticsResult } from '@/types';
import { MetricCard } from '@/components/MetricCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EventsTimelineChart } from '@/charts/EventsTimelineChart';
import { EpsChart } from '@/charts/EpsChart';
import { LatencyTrendChart } from '@/charts/LatencyTrendChart';
import { CategoryDistributionChart } from '@/charts/CategoryDistributionChart';
import { formatCurrency, formatNumber } from '@/lib/utils';

const WINDOWS: Array<{ id: AnalyticsWindow; label: string }> = [
  { id: '1m', label: 'Last 1 Minute' },
  { id: '5m', label: 'Last 5 Minutes' },
  { id: '15m', label: 'Last 15 Minutes' },
  { id: '1h', label: 'Last 1 Hour' },
];

interface AnalyticsPageProps {
  /** Increments or updates when new stats arrive to trigger live window refresh */
  liveTick: number;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({ liveTick }) => {
  const [selectedWindow, setSelectedWindow] = useState<AnalyticsWindow>('5m');
  const [data, setData] = useState<WindowAnalyticsResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const fetchWindowAnalytics = useCallback(async (win: AnalyticsWindow) => {
    try {
      const res = await api.getAnalytics(win);
      setData(res);
      setError(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    fetchWindowAnalytics(selectedWindow);
  }, [selectedWindow, fetchWindowAnalytics]);

  // Auto-refresh whenever live events arrive
  useEffect(() => {
    if (liveTick > 0) {
      fetchWindowAnalytics(selectedWindow);
    }
  }, [liveTick, selectedWindow, fetchWindowAnalytics]);

  return (
    <div className="space-y-6">
      {/* Window Selector Bar */}
      <div className="saas-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">Time-Window Real-Time Analytics</h2>
          <p className="text-xs text-muted-foreground">
            Automatically recomputes metrics from incoming SQLite-persisted stream windows
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {WINDOWS.map((w) => (
            <button
              key={w.id}
              onClick={() => setSelectedWindow(w.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                selectedWindow === w.id
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              {w.label}
            </button>
          ))}
          <Button
            size="icon"
            variant="outline"
            onClick={() => fetchWindowAnalytics(selectedWindow)}
            title="Refresh window analytics"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          Failed to load window analytics: {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          title="Processed Events"
          value={data ? formatNumber(data.processedEvents) : '—'}
          subtitle={data ? `${formatNumber(data.totalEvents)} total in window` : ''}
          icon={CheckCircle2}
          accent="emerald"
        />
        <MetricCard
          title="Window EPS"
          value={data ? data.eventsPerSecond.toFixed(2) : '0.00'}
          subtitle={data?.windowLabel}
          icon={Zap}
          accent="purple"
        />
        <MetricCard
          title="Avg Event Value"
          value={data ? formatCurrency(data.avgEventValue) : '$0.00'}
          subtitle="Mean payload value"
          icon={DollarSign}
          accent="blue"
        />
        <MetricCard
          title="Avg Latency"
          value={data ? `${data.avgProcessingLatencyMs} ms` : '—'}
          subtitle="Pipeline execution time"
          icon={Clock}
          accent="blue"
        />
        <MetricCard
          title="Success Rate"
          value={data ? `${data.successPercentage}%` : '—'}
          subtitle={data ? `${data.failedEvents} failed · ${data.filteredEvents} filtered` : ''}
          icon={ShieldCheck}
          accent="emerald"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Throughput Volume ({data?.windowLabel})</CardTitle>
            <CardDescription>Received vs processed events across time buckets</CardDescription>
          </CardHeader>
          <CardContent>
            <EventsTimelineChart data={data?.timeSeries ?? []} height={260} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Events Per Second Velocity</CardTitle>
            <CardDescription>Bucketed EPS over {data?.windowLabel?.toLowerCase()}</CardDescription>
          </CardHeader>
          <CardContent>
            <EpsChart data={data?.timeSeries ?? []} height={260} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Processing Latency Trend</CardTitle>
            <CardDescription>Average pipeline latency (ms) per bucket</CardDescription>
          </CardHeader>
          <CardContent>
            <LatencyTrendChart data={data?.timeSeries ?? []} height={250} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Category Distribution</CardTitle>
            <CardDescription>Events segmented by stream category</CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryDistributionChart
              data={data?.categoryDistribution ?? []}
              height={250}
            />
          </CardContent>
        </Card>
      </div>

      {/* Category Breakdown Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Category Performance Matrix</CardTitle>
            <CardDescription>Detailed breakdown for {data?.windowLabel}</CardDescription>
          </div>
          <Layers className="h-4 w-4 text-blue-400" />
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-secondary/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right">Total</th>
                  <th className="px-4 py-3 font-medium text-right">Processed</th>
                  <th className="px-4 py-3 font-medium text-right">Filtered</th>
                  <th className="px-4 py-3 font-medium text-right">Failed</th>
                  <th className="px-4 py-3 font-medium text-right">Avg Value</th>
                  <th className="px-4 py-3 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(data?.categoryDistribution ?? []).map((row) => (
                  <tr key={row.category} className="hover:bg-secondary/30">
                    <td className="px-4 py-2.5 font-medium">{row.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{row.count}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-400">
                      {row.processedCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-amber-400">
                      {row.filteredCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-400">
                      {row.failedCount}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(row.avgValue)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-blue-400">
                      {row.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
