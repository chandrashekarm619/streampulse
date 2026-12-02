import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Search,
  SearchX,
} from 'lucide-react';
import { api } from '@/services/api';
import {
  EVENT_CATEGORIES,
  EventsPageResponse,
  ProcessedStreamEvent,
} from '@/types';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { EventStatusBadge } from '@/components/StatusBadge';
import { EventDetailModal } from '@/components/EventDetailModal';
import { formatCurrency, formatDateTime, formatNumber } from '@/lib/utils';

export const EventExplorerPage: React.FC = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState('all');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [sort, setSort] = useState<'desc' | 'asc'>('desc');
  const [page, setPage] = useState(1);
  const [limit] = useState(15);

  const [result, setResult] = useState<EventsPageResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<ProcessedStreamEvent | null>(null);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.getEvents({
        search: search || undefined,
        category,
        status,
        startTime: startTime ? new Date(startTime).toISOString() : undefined,
        endTime: endTime ? new Date(endTime).toISOString() : undefined,
        sort,
        page,
        limit,
      });
      setResult(data);
      setError(null);
    } catch (err) {
      setError(String(err));
    } finally {
      setLoading(false);
    }
  }, [search, category, status, startTime, endTime, sort, page, limit]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchEvents();
    }, 180);
    return () => clearTimeout(t);
  }, [fetchEvents]);

  const handleResetFilters = () => {
    setSearch('');
    setCategory('all');
    setStatus('all');
    setStartTime('');
    setEndTime('');
    setSort('desc');
    setPage(1);
  };

  const exportUrl = api.getEventsExportUrl({
    search: search || undefined,
    category,
    status,
    startTime: startTime ? new Date(startTime).toISOString() : undefined,
    endTime: endTime ? new Date(endTime).toISOString() : undefined,
    sort,
  });

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-base">SQLite Event Explorer</CardTitle>
            <CardDescription>
              Query, filter, inspect, and export persisted stream events
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setSort((prev) => (prev === 'desc' ? 'asc' : 'desc'));
                setPage(1);
              }}
            >
              <ArrowUpDown className="h-3.5 w-3.5" />
              Sort: {sort === 'desc' ? 'Newest First' : 'Oldest First'}
            </Button>
            <Button size="sm" variant="outline" onClick={fetchEvents}>
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <a href={exportUrl} download>
              <Button size="sm" variant="blue">
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </Button>
            </a>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Filters */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
            <div className="relative xl:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by Event ID, User ID, or Source..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                className="pl-9"
              />
            </div>

            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background/70 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All Categories</option>
              {EVENT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-input bg-background/70 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="all">All Statuses</option>
              <option value="processed">Processed</option>
              <option value="filtered">Filtered</option>
              <option value="failed">Failed</option>
            </select>

            <Button variant="secondary" size="sm" onClick={handleResetFilters} className="h-9">
              Clear Filters
            </Button>
          </div>

          {/* Date/Time Range */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                Start Date &amp; Time
              </label>
              <Input
                type="datetime-local"
                value={startTime}
                onChange={(e) => {
                  setStartTime(e.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground">
                End Date &amp; Time
              </label>
              <Input
                type="datetime-local"
                value={endTime}
                onChange={(e) => {
                  setEndTime(e.target.value);
                  setPage(1);
                }}
              />
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
              {error}
            </div>
          )}

          {/* Results Table */}
          {loading && !result ? (
            <div className="flex items-center justify-center py-16 text-sm text-muted-foreground">
              Loading events from SQLite...
            </div>
          ) : !result || result.events.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-14 text-center">
              <SearchX className="h-8 w-8 text-muted-foreground" />
              <p className="mt-3 text-sm font-medium">No matching events found</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Try adjusting your search query, category, status, or time range.
              </p>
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
                    <th className="px-4 py-3 font-medium">User ID</th>
                    <th className="px-4 py-3 font-medium text-right">Value</th>
                    <th className="px-4 py-3 font-medium text-right">Latency</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {result.events.map((ev) => (
                    <tr
                      key={ev.eventId}
                      onClick={() => setSelectedEvent(ev)}
                      className="cursor-pointer transition-colors hover:bg-secondary/40"
                    >
                      <td className="px-4 py-2.5 font-mono font-medium">{ev.eventId}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">
                        {formatDateTime(ev.timestamp)}
                      </td>
                      <td className="px-4 py-2.5 font-medium">{ev.eventType}</td>
                      <td className="px-4 py-2.5 font-mono text-muted-foreground">{ev.source}</td>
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
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {result && (
            <div className="flex flex-col items-center justify-between gap-3 pt-2 sm:flex-row">
              <p className="text-xs text-muted-foreground">
                Showing page <span className="font-mono text-foreground">{result.page}</span> of{' '}
                <span className="font-mono text-foreground">{result.totalPages}</span> (
                <span className="font-mono text-foreground">{formatNumber(result.total)}</span>{' '}
                total events)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={result.page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={result.page >= result.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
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
