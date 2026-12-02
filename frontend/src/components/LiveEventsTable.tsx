import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ProcessedStreamEvent } from '@/types';
import { EventStatusBadge } from '@/components/StatusBadge';
import { formatCurrency, formatTime } from '@/lib/utils';
import { Radio } from 'lucide-react';

interface LiveEventsTableProps {
  events: ProcessedStreamEvent[];
  onSelectEvent?: (event: ProcessedStreamEvent) => void;
  compact?: boolean;
}

export const LiveEventsTable: React.FC<LiveEventsTableProps> = ({
  events,
  onSelectEvent,
  compact = false,
}) => {
  if (events.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-14 text-center">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-secondary">
          <Radio className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="mt-3 text-sm font-medium">No events in live buffer</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Start or resume the stream to watch real-time events flow through the pipeline.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border">
      <table className="w-full text-left text-xs">
        <thead className="border-b bg-secondary/50 text-[11px] uppercase tracking-wider text-muted-foreground">
          <tr>
            <th className="px-4 py-3 font-medium">Event ID</th>
            <th className="px-4 py-3 font-medium">Time</th>
            <th className="px-4 py-3 font-medium">Category</th>
            {!compact && <th className="px-4 py-3 font-medium">Source</th>}
            <th className="px-4 py-3 font-medium">User ID</th>
            <th className="px-4 py-3 font-medium text-right">Value</th>
            <th className="px-4 py-3 font-medium text-right">Latency</th>
            <th className="px-4 py-3 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border/60">
          <AnimatePresence initial={false}>
            {events.map((ev) => (
              <motion.tr
                key={ev.eventId}
                initial={{ opacity: 0, backgroundColor: 'rgba(16, 185, 129, 0.14)' }}
                animate={{ opacity: 1, backgroundColor: 'rgba(0, 0, 0, 0)' }}
                transition={{ duration: 0.45 }}
                onClick={() => onSelectEvent?.(ev)}
                className={
                  onSelectEvent
                    ? 'cursor-pointer transition-colors hover:bg-secondary/40'
                    : 'transition-colors hover:bg-secondary/40'
                }
              >
                <td className="px-4 py-2.5 font-mono font-medium text-foreground">
                  {ev.eventId}
                </td>
                <td className="px-4 py-2.5 font-mono text-muted-foreground">
                  {formatTime(ev.timestamp)}
                </td>
                <td className="px-4 py-2.5">
                  <span className="font-medium text-foreground">{ev.eventType}</span>
                </td>
                {!compact && (
                  <td className="px-4 py-2.5 font-mono text-muted-foreground">
                    {ev.source}
                  </td>
                )}
                <td className="px-4 py-2.5 font-mono text-muted-foreground">
                  {ev.userId || <span className="italic text-rose-400">missing</span>}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-medium">
                  {formatCurrency(ev.value)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono text-muted-foreground">
                  {ev.latencyMs}ms
                </td>
                <td className="px-4 py-2.5">
                  <EventStatusBadge status={ev.status} />
                </td>
              </motion.tr>
            ))}
          </AnimatePresence>
        </tbody>
      </table>
    </div>
  );
};
