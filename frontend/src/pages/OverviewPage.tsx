import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Inbox,
  Radio,
  Zap,
} from 'lucide-react';
import { LiveStatsSnapshot, ProcessedStreamEvent, StreamState } from '@/types';
import { MetricCard } from '@/components/MetricCard';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EventsTimelineChart } from '@/charts/EventsTimelineChart';
import { EpsChart } from '@/charts/EpsChart';
import { CategoryDistributionChart } from '@/charts/CategoryDistributionChart';
import { SuccessFailureChart } from '@/charts/SuccessFailureChart';
import { LiveEventsTable } from '@/components/LiveEventsTable';
import { EventDetailModal } from '@/components/EventDetailModal';
import { formatNumber } from '@/lib/utils';

interface OverviewPageProps {
  stats: LiveStatsSnapshot | null;
  liveEvents: ProcessedStreamEvent[];
  streamState: StreamState;
}

export const OverviewPage: React.FC<OverviewPageProps> = ({
  stats,
  liveEvents,
  streamState,
}) => {
  const [selectedEvent, setSelectedEvent] = useState<ProcessedStreamEvent | null>(null);

  const statusText =
    streamState === 'running'
      ? 'Active'
      : streamState === 'paused'
      ? 'Paused'
      : 'Stopped';

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <MetricCard
          title="Events Received"
          value={stats ? formatNumber(stats.totalReceived) : '—'}
          subtitle="Total ingested payloads"
          icon={Inbox}
          accent="blue"
        />
        <MetricCard
          title="Events Processed"
          value={stats ? formatNumber(stats.totalProcessed) : '—'}
          subtitle={stats ? `${stats.successRate}% success rate` : 'Calculating...'}
          icon={CheckCircle2}
          accent="emerald"
        />
        <MetricCard
          title="Events / Sec (EPS)"
          value={stats ? stats.eventsPerSecond.toFixed(2) : '0.00'}
          subtitle="10s sliding throughput"
          icon={Zap}
          accent="purple"
          pulse={streamState === 'running'}
        />
        <MetricCard
          title="Avg Latency"
          value={stats ? `${stats.avgProcessingLatencyMs} ms` : '—'}
          subtitle="End-to-end pipeline"
          icon={Clock}
          accent="blue"
        />
        <MetricCard
          title="Failed Events"
          value={stats ? formatNumber(stats.totalFailed) : '—'}
          subtitle={stats ? `${formatNumber(stats.totalFiltered)} filtered out` : ''}
          icon={AlertTriangle}
          accent="rose"
        />
        <MetricCard
          title="Stream Status"
          value={statusText}
          subtitle={
            stats
              ? `Uptime ${Math.floor(stats.uptimeSeconds / 60)}m ${stats.uptimeSeconds % 60}s`
              : 'Connecting...'
          }
          icon={Radio}
          accent={streamState === 'running' ? 'emerald' : streamState === 'paused' ? 'amber' : 'purple'}
          pulse={streamState === 'running'}
        />
      </div>

      {/* Primary Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Events Received &amp; Processed Over Time</CardTitle>
              <CardDescription>
                Live 2-minute window sampled in 5-second buckets
              </CardDescription>
            </div>
            <Activity className="h-4 w-4 text-emerald-400" />
          </CardHeader>
          <CardContent>
            <EventsTimelineChart data={stats?.timeSeries ?? []} height={270} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Processing Success vs Failure</CardTitle>
            <CardDescription>
              Cumulative outcome across pipeline stages
            </CardDescription>
          </CardHeader>
          <CardContent>
            <SuccessFailureChart
              processed={stats?.totalProcessed ?? 0}
              failed={stats?.totalFailed ?? 0}
              filtered={stats?.totalFiltered ?? 0}
              height={270}
            />
          </CardContent>
        </Card>
      </div>

      {/* Secondary Charts */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Events Per Second (EPS)</CardTitle>
            <CardDescription>
              Real-time ingestion velocity over the active 2-minute window
            </CardDescription>
          </CardHeader>
          <CardContent>
            <EpsChart data={stats?.timeSeries ?? []} height={240} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Event Distribution by Category</CardTitle>
            <CardDescription>
              Volume breakdown across the 6 event streams
            </CardDescription>
          </CardHeader>
          <CardContent>
            <CategoryDistributionChart
              data={stats?.categoryDistribution ?? []}
              height={240}
            />
          </CardContent>
        </Card>
      </div>

      {/* Latest Live Events Preview */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent Stream Feed</CardTitle>
            <CardDescription>
              Click any event row to inspect its pipeline execution trace
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <LiveEventsTable
            events={liveEvents.slice(0, 8)}
            onSelectEvent={setSelectedEvent}
            compact
          />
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
