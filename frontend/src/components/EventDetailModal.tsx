import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { EventStatusBadge } from '@/components/StatusBadge';
import { ProcessedStreamEvent } from '@/types';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { CheckCircle2, Clock, AlertTriangle, SkipForward, Filter } from 'lucide-react';

interface EventDetailModalProps {
  event: ProcessedStreamEvent | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  event,
  open,
  onOpenChange,
}) => {
  if (!event) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2.5 pr-6">
            <DialogTitle className="font-mono text-base">{event.eventId}</DialogTitle>
            <EventStatusBadge status={event.status} />
            <Badge variant="purple">{event.eventType}</Badge>
          </div>
          <p className="text-xs text-muted-foreground">
            Ingested at {formatDateTime(event.timestamp)} · Total Latency{' '}
            <span className="font-mono text-foreground">{event.latencyMs} ms</span>
          </p>
        </DialogHeader>

        {event.failureReason && (
          <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
            <span className="font-semibold">Pipeline Note: </span>
            {event.failureReason}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border bg-secondary/40 p-3">
            <p className="text-[11px] text-muted-foreground">Source</p>
            <p className="mt-1 font-mono text-xs font-medium">{event.source}</p>
          </div>
          <div className="rounded-lg border bg-secondary/40 p-3">
            <p className="text-[11px] text-muted-foreground">User ID</p>
            <p className="mt-1 font-mono text-xs font-medium">{event.userId || '(missing)'}</p>
          </div>
          <div className="rounded-lg border bg-secondary/40 p-3">
            <p className="text-[11px] text-muted-foreground">Event Value</p>
            <p className="mt-1 font-mono text-xs font-semibold text-emerald-400">
              {formatCurrency(event.value)}
            </p>
          </div>
          <div className="rounded-lg border bg-secondary/40 p-3">
            <p className="text-[11px] text-muted-foreground">Enriched Score</p>
            <p className="mt-1 font-mono text-xs font-semibold text-blue-400">
              {event.transformedData ? `${event.transformedData.enrichedScore}/100` : 'N/A'}
            </p>
          </div>
        </div>

        {/* Stage Trace */}
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Pipeline Execution Trace
          </h4>
          <div className="space-y-2">
            {event.stageTraces.map((trace, idx) => {
              const Icon =
                trace.status === 'completed'
                  ? CheckCircle2
                  : trace.status === 'failed'
                  ? AlertTriangle
                  : trace.status === 'dropped'
                  ? Filter
                  : SkipForward;

              const color =
                trace.status === 'completed'
                  ? 'text-emerald-400'
                  : trace.status === 'failed'
                  ? 'text-rose-400'
                  : trace.status === 'dropped'
                  ? 'text-amber-400'
                  : 'text-muted-foreground';

              return (
                <div
                  key={`${trace.stage}-${idx}`}
                  className="flex items-center justify-between rounded-lg border bg-background/50 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon className={`h-4 w-4 shrink-0 ${color}`} />
                    <span className="capitalize font-medium">{trace.stage}</span>
                    {trace.detail && (
                      <span className="truncate text-muted-foreground">
                        — {trace.detail}
                      </span>
                    )}
                  </div>
                  <span className="ml-2 flex items-center gap-1 font-mono text-[11px] text-muted-foreground shrink-0">
                    <Clock className="h-3 w-3" />
                    {trace.durationMs}ms
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Raw Metadata
            </h4>
            <pre className="max-h-40 overflow-auto rounded-lg border bg-secondary/40 p-3 font-mono text-[11px]">
              {JSON.stringify(event.metadata, null, 2)}
            </pre>
          </div>
          <div>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Transformed Payload
            </h4>
            <pre className="max-h-40 overflow-auto rounded-lg border bg-secondary/40 p-3 font-mono text-[11px]">
              {event.transformedData
                ? JSON.stringify(event.transformedData, null, 2)
                : '// Not transformed (dropped or failed)'}
            </pre>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
