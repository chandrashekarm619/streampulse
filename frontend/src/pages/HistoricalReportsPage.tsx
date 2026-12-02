import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Clock,
  Database,
  Download,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { api } from '@/services/api';
import { HistoricalReport, ProcessedStreamEvent } from '@/types';
import { MetricCard } from '@/components/MetricCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EventStatusBadge } from '@/components/StatusBadge';
import { EventDetailModal } from '@/components/EventDetailModal';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/utils';

export const HistoricalReportsPage: React.FC = () => {
  const [days, setDays] = useState<number>(7);
  const [report, setReport] = useState<HistoricalReport | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<ProcessedStreamEvent | null>(null);

  const loadReport = useCallback(async (numDays: number) => {
    setLoading(true);
    try {
      const res = await api.getHistoricalReport(numDays);
      setReport(res);
      setError(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(days);
  }, [days, loadReport]);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="saas-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">SQLite Historical Analytics &amp; Reports</h2>
          <p className="text-xs text-muted-foreground">
            Aggregated daily counts, hourly statistics, latency metrics, and failure audits
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[1, 3, 7, 14].map((d) => (
            <button
              key={d}
              onClick={() => setDays(d)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                days === d
                  ? 'bg-emerald-500 text-slate-950 shadow-sm'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              Last {d} {d === 1 ? 'Day' : 'Days'}
            </button>
          ))}
          <Button size="sm" variant="outline" onClick={() => loadReport(days)}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <a href={api.getHistoryExportUrl(days)} download>
            <Button size="sm" variant="purple">
              <Download className="h-3.5 w-3.5" />
              Export Report CSV
            </Button>
          </a>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          title="Stored Events"
          value={report ? formatNumber(report.summary.totalStoredEvents) : '—'}
          subtitle={`Across last ${days} day(s)`}
          icon={Database}
          accent="blue"
        />
        <MetricCard
          title="Success Rate"
          value={report ? `${report.summary.successRate}%` : '—'}
          subtitle={
            report
              ? `${formatNumber(report.summary.processedCount)} processed`
              : ''
          }
          icon={ShieldCheck}
          accent="emerald"
        />
        <MetricCard
          title="Avg Processing Latency"
          value={report ? `${report.summary.avgLatencyMs} ms` : '—'}
          subtitle="SQLite historical average"
          icon={Clock}
          accent="purple"
        />
        <MetricCard
          title="Failed Events"
          value={report ? formatNumber(report.summary.failedCount) : '—'}
          subtitle={
            report
              ? `${formatNumber(report.summary.filteredCount)} filtered out`
              : ''
          }
          icon={AlertTriangle}
          accent="rose"
        />
      </div>

      {/* Daily & Hourly Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Daily Event Volume</CardTitle>
              <CardDescription>Processed, filtered, and failed events per day</CardDescription>
            </div>
            <Calendar className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={report?.dailyCounts ?? []}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="processed" name="Processed" stackId="a" fill="#10b981" />
                <Bar dataKey="filtered" name="Filtered" stackId="a" fill="#f59e0b" />
                <Bar dataKey="failed" name="Failed" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Hourly Processing Statistics (Last 24h)</CardTitle>
            <CardDescription>Hourly throughput and validation failure counts</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={(report?.hourlyStats ?? []).map((h) => ({
                  ...h,
                  shortHour: h.hour.slice(11, 16),
                }))}
                margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.14)" />
                <XAxis dataKey="shortHour" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} allowDecimals={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    borderColor: 'hsl(var(--border))',
                    borderRadius: '10px',
                    fontSize: '12px',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar dataKey="total" name="Total Events" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                <Bar dataKey="failed" name="Failed" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Category Summaries */}
      <Card>
        <CardHeader>
          <CardTitle>Event Category Summaries</CardTitle>
          <CardDescription>Historical volume and average value per category</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full text-left text-xs">
              <thead className="border-b bg-secondary/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium text-right">Total Events</th>
                  <th className="px-4 py-3 font-medium text-right">Processed</th>
                  <th className="px-4 py-3 font-medium text-right">Filtered</th>
                  <th className="px-4 py-3 font-medium text-right">Failed</th>
                  <th className="px-4 py-3 font-medium text-right">Avg Value</th>
                  <th className="px-4 py-3 font-medium text-right">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {(report?.categorySummaries ?? []).map((cat) => (
                  <tr key={cat.category} className="hover:bg-secondary/30">
                    <td className="px-4 py-2.5 font-medium">{cat.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{formatNumber(cat.count)}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-emerald-400">
                      {formatNumber(cat.processedCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-amber-400">
                      {formatNumber(cat.filteredCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-rose-400">
                      {formatNumber(cat.failedCount)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono">
                      {formatCurrency(cat.avgValue)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono text-blue-400">
                      {cat.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Failed Events Report */}
      <Card>
        <CardHeader>
          <CardTitle>Failed Event Audit Log</CardTitle>
          <CardDescription>
            Recent validation &amp; processing errors recorded in SQLite (click a row for details)
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!report || report.failedEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed py-10 text-center text-xs text-muted-foreground">
              No failed events recorded in the selected time range.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border">
              <table className="w-full text-left text-xs">
                <thead className="border-b bg-secondary/50 text-[11px] uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3 font-medium">Event ID</th>
                    <th className="px-4 py-3 font-medium">Timestamp</th>
                    <th className="px-4 py-3 font-medium">Category</th>
                    <th className="px-4 py-3 font-medium">Source</th>
                    <th className="px-4 py-3 font-medium">Failure Reason</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {report.failedEvents.map((ev) => (
                    <tr
                      key={ev.eventId}
                      onClick={() => setSelectedEvent(ev)}
                      className="cursor-pointer hover:bg-secondary/40"
                    >
                      <td className="px-4 py-2.5 font-mono font-medium">{ev.eventId}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="px-4 py-2.5">{ev.eventType}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">{ev.source}</td>
                      <td className="px-4 py-2.5 text-rose-400">
                        {ev.failureReason || 'Unknown processing failure'}
                      </td>
                      <td className="px-4 py-2.5">
                        <EventStatusBadge status={ev.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <EventDetailModal
        event={selectedEvent}
        open={Boolean(selectedEvent)}
        onOpenChange={(open) => {
          if (!open) setSelectedEvent(null);
        }}
      />
    </div>
  );
};
