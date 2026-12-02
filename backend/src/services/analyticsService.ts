import {
  EVENT_CATEGORIES,
  AnalyticsWindow,
  CategoryDistributionItem,
  LiveStatsSnapshot,
  PipelineStageStats,
  ProcessedStreamEvent,
  StreamState,
  TimeSeriesPoint,
  WindowAnalyticsResult,
} from '../types/events.js';
import { getEventsSince, getOverallDbCounters } from '../database/db.js';

const WINDOW_CONFIG: Record<
  AnalyticsWindow,
  { ms: number; bucketMs: number; label: string }
> = {
  '1m': { ms: 60 * 1000, bucketMs: 5 * 1000, label: 'Last 1 Minute' },
  '5m': { ms: 5 * 60 * 1000, bucketMs: 15 * 1000, label: 'Last 5 Minutes' },
  '15m': { ms: 15 * 60 * 1000, bucketMs: 60 * 1000, label: 'Last 15 Minutes' },
  '1h': { ms: 60 * 60 * 1000, bucketMs: 3 * 60 * 1000, label: 'Last 1 Hour' },
};

function formatBucketTime(tsMs: number, includeSeconds: boolean): string {
  const d = new Date(tsMs);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return includeSeconds ? `${hh}:${mm}:${ss}` : `${hh}:${mm}`;
}

export function buildTimeSeries(
  events: ProcessedStreamEvent[],
  startMs: number,
  endMs: number,
  bucketMs: number
): TimeSeriesPoint[] {
  const includeSeconds = bucketMs < 60 * 1000;
  const alignedStart = Math.floor(startMs / bucketMs) * bucketMs;
  const alignedEnd = Math.floor(endMs / bucketMs) * bucketMs;

  const buckets = new Map<
    number,
    {
      received: number;
      processed: number;
      failed: number;
      filtered: number;
      latencySum: number;
      valueSum: number;
    }
  >();

  for (let t = alignedStart; t <= alignedEnd; t += bucketMs) {
    buckets.set(t, {
      received: 0,
      processed: 0,
      failed: 0,
      filtered: 0,
      latencySum: 0,
      valueSum: 0,
    });
  }

  for (const ev of events) {
    const bucketKey = Math.floor(ev.timestampMs / bucketMs) * bucketMs;
    const b = buckets.get(bucketKey);
    if (!b) continue;
    b.received += 1;
    if (ev.status === 'processed') b.processed += 1;
    else if (ev.status === 'failed') b.failed += 1;
    else if (ev.status === 'filtered') b.filtered += 1;
    b.latencySum += ev.latencyMs;
    b.valueSum += ev.value;
  }

  const bucketSec = bucketMs / 1000;
  const points: TimeSeriesPoint[] = [];
  for (const [ts, b] of buckets.entries()) {
    points.push({
      time: formatBucketTime(ts, includeSeconds),
      timestampMs: ts,
      received: b.received,
      processed: b.processed,
      failed: b.failed,
      filtered: b.filtered,
      eps: Number((b.received / bucketSec).toFixed(2)),
      avgLatencyMs:
        b.received > 0 ? Number((b.latencySum / b.received).toFixed(2)) : 0,
      avgValue:
        b.received > 0 ? Number((b.valueSum / b.received).toFixed(2)) : 0,
    });
  }

  return points;
}

export function buildCategoryDistribution(
  events: ProcessedStreamEvent[]
): CategoryDistributionItem[] {
  const total = events.length;
  const map = new Map<
    string,
    {
      count: number;
      processedCount: number;
      failedCount: number;
      filteredCount: number;
      valueSum: number;
    }
  >();

  for (const cat of EVENT_CATEGORIES) {
    map.set(cat, {
      count: 0,
      processedCount: 0,
      failedCount: 0,
      filteredCount: 0,
      valueSum: 0,
    });
  }

  for (const ev of events) {
    const entry = map.get(ev.eventType);
    if (!entry) continue;
    entry.count += 1;
    if (ev.status === 'processed') entry.processedCount += 1;
    else if (ev.status === 'failed') entry.failedCount += 1;
    else if (ev.status === 'filtered') entry.filteredCount += 1;
    entry.valueSum += ev.value;
  }

  return EVENT_CATEGORIES.map((cat) => {
    const entry = map.get(cat)!;
    return {
      category: cat,
      count: entry.count,
      processedCount: entry.processedCount,
      failedCount: entry.failedCount,
      filteredCount: entry.filteredCount,
      avgValue:
        entry.count > 0 ? Number((entry.valueSum / entry.count).toFixed(2)) : 0,
      percentage: total > 0 ? Number(((entry.count / total) * 100).toFixed(1)) : 0,
    };
  });
}

export function computeWindowAnalytics(window: AnalyticsWindow): WindowAnalyticsResult {
  const cfg = WINDOW_CONFIG[window] ?? WINDOW_CONFIG['5m'];
  const now = Date.now();
  const sinceMs = now - cfg.ms;
  const events = getEventsSince(sinceMs);

  const totalEvents = events.length;
  let processedEvents = 0;
  let failedEvents = 0;
  let filteredEvents = 0;
  let latencySum = 0;
  let valueSum = 0;

  for (const ev of events) {
    if (ev.status === 'processed') processedEvents += 1;
    else if (ev.status === 'failed') failedEvents += 1;
    else if (ev.status === 'filtered') filteredEvents += 1;
    latencySum += ev.latencyMs;
    valueSum += ev.value;
  }

  const windowSec = cfg.ms / 1000;
  const attempted = processedEvents + failedEvents;
  const successPercentage =
    attempted > 0 ? Number(((processedEvents / attempted) * 100).toFixed(1)) : 100;

  return {
    window,
    windowLabel: cfg.label,
    totalEvents,
    processedEvents,
    failedEvents,
    filteredEvents,
    eventsPerSecond: Number((totalEvents / windowSec).toFixed(2)),
    avgEventValue:
      totalEvents > 0 ? Number((valueSum / totalEvents).toFixed(2)) : 0,
    avgProcessingLatencyMs:
      totalEvents > 0 ? Number((latencySum / totalEvents).toFixed(2)) : 0,
    successPercentage,
    categoryDistribution: buildCategoryDistribution(events),
    timeSeries: buildTimeSeries(events, sinceMs, now, cfg.bucketMs),
  };
}

export function computeLiveStatsSnapshot(params: {
  streamState: StreamState;
  uptimeSeconds: number;
  lastEventAt: string | null;
  pipelineStages: PipelineStageStats[];
}): LiveStatsSnapshot {
  const now = Date.now();
  const counters = getOverallDbCounters();

  // Recent 10-second sliding window for real-time EPS
  const recent10s = getEventsSince(now - 10_000);
  const eventsPerSecond =
    params.streamState === 'running'
      ? Number((recent10s.length / 10).toFixed(2))
      : 0;

  // 2-minute chart window in 5-second buckets for smooth Overview live charts
  const overviewStartMs = now - 120_000;
  const overviewEvents = getEventsSince(overviewStartMs);

  // Category distribution across all recent 15m or overall events (fallback to overall if recent is empty)
  const last15mEvents = getEventsSince(now - 15 * 60 * 1000);
  const distributionEvents =
    last15mEvents.length > 0 ? last15mEvents : getEventsSince(0);

  const attempted = counters.processedCount + counters.failedCount;
  const successRate =
    attempted > 0
      ? Number(((counters.processedCount / attempted) * 100).toFixed(1))
      : 100;

  return {
    streamState: params.streamState,
    totalReceived: counters.totalEvents,
    totalProcessed: counters.processedCount,
    totalFiltered: counters.filteredCount,
    totalFailed: counters.failedCount,
    eventsPerSecond,
    avgProcessingLatencyMs: counters.avgLatencyMs,
    successRate,
    uptimeSeconds: params.uptimeSeconds,
    lastEventAt: params.lastEventAt,
    timeSeries: buildTimeSeries(overviewEvents, overviewStartMs, now, 5_000),
    categoryDistribution: buildCategoryDistribution(distributionEvents),
    pipelineStages: params.pipelineStages,
  };
}

function csvEscape(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function formatEventsAsCsv(events: ProcessedStreamEvent[]): string {
  const headers = [
    'Event ID',
    'Timestamp',
    'Category',
    'Source',
    'User ID',
    'Value',
    'Status',
    'Latency (ms)',
    'Processed At',
    'Value Tier',
    'Enriched Score',
    'Failure Reason',
  ];

  const rows = events.map((ev) =>
    [
      ev.eventId,
      ev.timestamp,
      ev.eventType,
      ev.source,
      ev.userId,
      ev.value,
      ev.status,
      ev.latencyMs,
      ev.processedAt,
      ev.transformedData?.valueTier ?? '',
      ev.transformedData?.enrichedScore ?? '',
      ev.failureReason ?? '',
    ]
      .map(csvEscape)
      .join(',')
  );

  return [headers.join(','), ...rows].join('\n');
}
