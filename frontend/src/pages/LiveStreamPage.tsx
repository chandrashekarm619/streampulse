import React, { useMemo, useState } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Zap,
  CheckCircle2,
  AlertTriangle,
  Filter,
} from 'lucide-react';
import { EVENT_CATEGORIES, LiveStatsSnapshot, ProcessedStreamEvent, StreamState } from '@/types';
import { ConnectionStatus } from '@/hooks/useStreamSocket';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConnectionBadge, StreamStateBadge } from '@/components/StatusBadge';
import { LiveEventsTable } from '@/components/LiveEventsTable';
import { EventDetailModal } from '@/components/EventDetailModal';
import { formatNumber } from '@/lib/utils';

interface LiveStreamPageProps {
  stats: LiveStatsSnapshot | null;
  liveEvents: ProcessedStreamEvent[];
  streamState: StreamState;
  connectionStatus: ConnectionStatus;
  actionLoading: boolean;
  onStart: () => void;
  onPause: () => void;
  onResume: () => void;
  onStop: () => void;
  onClear: () => void;
}

export const LiveStreamPage: React.FC<LiveStreamPageProps> = ({
  stats,
  liveEvents,
  streamState,
  connectionStatus,
  actionLoading,
  onStart,
  onPause,
  onResume,
  onStop,
  onClear,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedEvent, setSelectedEvent] = useState<ProcessedStreamEvent | null>(null);

  const filteredLiveEvents = useMemo(() => {
    if (selectedCategory === 'all') return liveEvents;
    return liveEvents.filter((e) => e.eventType === selectedCategory);
  }, [liveEvents, selectedCategory]);

  const bufferStats = useMemo(() => {
    let processed = 0;
    let failed = 0;
    let filtered = 0;
    for (const ev of liveEvents) {
      if (ev.status === 'processed') processed++;
      else if (ev.status === 'failed') failed++;
      else if (ev.status === 'filtered') filtered++;
    }
    return { processed, failed, filtered };
  }, [liveEvents]);

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <CardTitle className="text-base">Real-Time Event Generator &amp; Feed</CardTitle>
                <ConnectionBadge status={connectionStatus} />
                <StreamStateBadge state={streamState} />
              </div>
              <CardDescription className="mt-1">
                Simulated events emitted every 500–1000ms over Socket.IO with live pipeline processing
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={onStart}
                disabled={actionLoading || streamState === 'running'}
              >
                <Play className="h-3.5 w-3.5" />
                Start Streaming
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={onPause}
                disabled={actionLoading || streamState !== 'running'}
              >
                <Pause className="h-3.5 w-3.5 text-amber-400" />
                Pause
              </Button>
              <Button
                size="sm"
                variant="blue"
                onClick={onResume}
                disabled={actionLoading || streamState !== 'paused'}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Resume
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={onStop}
                disabled={actionLoading || streamState === 'stopped'}
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </Button>
              <Button size="sm" variant="secondary" onClick={onClear}>
                <Trash2 className="h-3.5 w-3.5" />
                Clear Events
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Live Counters */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="saas-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total Received</span>
            <Zap className="h-4 w-4 text-violet-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold">
            {stats ? formatNumber(stats.totalReceived) : '0'}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {stats ? `${stats.eventsPerSecond.toFixed(2)} EPS live` : '0.00 EPS'}
          </p>
        </div>

        <div className="saas-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Processed (Feed / Total)</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-400">
            {bufferStats.processed}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              / {stats ? formatNumber(stats.totalProcessed) : 0}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">In active feed buffer</p>
        </div>

        <div className="saas-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Filtered (Feed / Total)</span>
            <Filter className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-400">
            {bufferStats.filtered}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              / {stats ? formatNumber(stats.totalFiltered) : 0}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Dropped by active rules</p>
        </div>

        <div className="saas-card p-4">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Failed (Feed / Total)</span>
            <AlertTriangle className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-rose-400">
            {bufferStats.failed}{' '}
            <span className="text-sm font-normal text-muted-foreground">
              / {stats ? formatNumber(stats.totalFailed) : 0}
            </span>
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">Validation or timeout errors</p>
        </div>
      </div>

      {/* Category Filter + Live Event Table */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Incoming Event Stream ({filteredLiveEvents.length})</CardTitle>
            <CardDescription>
              Real-time deduplicated event stream — click any row for full JSON &amp; stage trace
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-emerald-500/20 text-emerald-400 ring-1 ring-emerald-500/40'
                  : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
              }`}
            >
              All
            </button>
            {EVENT_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  selectedCategory === cat
                    ? 'bg-blue-500/20 text-blue-400 ring-1 ring-blue-500/40'
                    : 'bg-secondary/60 text-muted-foreground hover:text-foreground'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </CardHeader>
        <CardContent>
          <LiveEventsTable
            events={filteredLiveEvents}
            onSelectEvent={setSelectedEvent}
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
