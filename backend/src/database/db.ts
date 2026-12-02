import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import { env } from '../config/env.js';
import {
  CategoryDistributionItem,
  EVENT_CATEGORIES,
  EVENT_SOURCES,
  EventCategory,
  EventStatus,
  HistoricalReport,
  ProcessedStreamEvent,
  ProcessingRules,
} from '../types/events.js';

export const DEFAULT_PROCESSING_RULES: ProcessingRules = {
  allowedEventTypes: [...EVENT_CATEGORIES],
  allowedSources: [...EVENT_SOURCES],
  minValue: 0,
  maxValue: 10000,
  dropInvalidEvents: true,
  anonymizeUserId: false,
  enrichMetadata: true,
  simulateFailureRate: 0.05,
  intervalMinMs: env.eventIntervalMinMs,
  intervalMaxMs: env.eventIntervalMaxMs,
};

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dbDir = path.dirname(env.dbPath);
  fs.mkdirSync(dbDir, { recursive: true });

  const db = new DatabaseSync(env.dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA synchronous = NORMAL;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS events (
      event_id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      timestamp_ms INTEGER NOT NULL,
      event_type TEXT NOT NULL,
      source TEXT NOT NULL,
      user_id TEXT NOT NULL,
      value REAL NOT NULL,
      status TEXT NOT NULL,
      latency_ms REAL NOT NULL,
      processed_at TEXT NOT NULL,
      failure_reason TEXT,
      metadata_json TEXT NOT NULL,
      transformed_json TEXT,
      stage_traces_json TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_events_timestamp_ms ON events(timestamp_ms DESC);
    CREATE INDEX IF NOT EXISTS idx_events_event_type ON events(event_type);
    CREATE INDEX IF NOT EXISTS idx_events_status ON events(status);
    CREATE INDEX IF NOT EXISTS idx_events_source ON events(source);

    CREATE TABLE IF NOT EXISTS processing_rules (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      rules_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  dbInstance = db;
  return db;
}

function rowToEvent(row: Record<string, unknown>): ProcessedStreamEvent {
  return {
    eventId: String(row.event_id),
    timestamp: String(row.timestamp),
    timestampMs: Number(row.timestamp_ms),
    eventType: String(row.event_type) as EventCategory,
    source: String(row.source),
    userId: String(row.user_id),
    value: Number(row.value),
    status: String(row.status) as EventStatus,
    latencyMs: Number(row.latency_ms),
    processedAt: String(row.processed_at),
    failureReason: row.failure_reason ? String(row.failure_reason) : undefined,
    metadata: safeParseJson<Record<string, unknown>>(row.metadata_json, {}),
    transformedData: row.transformed_json
      ? safeParseJson(row.transformed_json, undefined)
      : undefined,
    stageTraces: safeParseJson(row.stage_traces_json, []),
  };
}

function safeParseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string') return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function insertEvent(event: ProcessedStreamEvent): boolean {
  const db = getDb();
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO events (
      event_id, timestamp, timestamp_ms, event_type, source, user_id, value,
      status, latency_ms, processed_at, failure_reason, metadata_json,
      transformed_json, stage_traces_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const result = stmt.run(
    event.eventId,
    event.timestamp,
    event.timestampMs,
    event.eventType,
    event.source,
    event.userId,
    event.value,
    event.status,
    event.latencyMs,
    event.processedAt,
    event.failureReason ?? null,
    JSON.stringify(event.metadata ?? {}),
    event.transformedData ? JSON.stringify(event.transformedData) : null,
    JSON.stringify(event.stageTraces ?? [])
  );

  return Number(result.changes) > 0;
}

export interface EventQueryFilters {
  search?: string;
  category?: string;
  status?: string;
  source?: string;
  startTime?: string;
  endTime?: string;
  sort?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

function buildWhereClause(filters: EventQueryFilters): { whereSql: string; params: unknown[] } {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.search && filters.search.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push('(event_id LIKE ? OR user_id LIKE ? OR source LIKE ?)');
    params.push(term, term, term);
  }

  if (filters.category && filters.category !== 'all') {
    conditions.push('event_type = ?');
    params.push(filters.category);
  }

  if (filters.status && filters.status !== 'all') {
    conditions.push('status = ?');
    params.push(filters.status);
  }

  if (filters.source && filters.source !== 'all') {
    conditions.push('source = ?');
    params.push(filters.source);
  }

  if (filters.startTime) {
    const startMs = Date.parse(filters.startTime);
    if (!Number.isNaN(startMs)) {
      conditions.push('timestamp_ms >= ?');
      params.push(startMs);
    }
  }

  if (filters.endTime) {
    const endMs = Date.parse(filters.endTime);
    if (!Number.isNaN(endMs)) {
      conditions.push('timestamp_ms <= ?');
      params.push(endMs);
    }
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  return { whereSql, params };
}

export function queryEvents(filters: EventQueryFilters) {
  const db = getDb();
  const page = Math.max(1, Number(filters.page || 1));
  const limit = Math.min(200, Math.max(1, Number(filters.limit || 20)));
  const offset = (page - 1) * limit;
  const sortOrder = filters.sort === 'asc' ? 'ASC' : 'DESC';

  const { whereSql, params } = buildWhereClause(filters);

  const countRow = db
    .prepare(`SELECT COUNT(*) AS total FROM events ${whereSql}`)
    .get(...params);
  const total = Number(countRow?.total ?? 0);

  const rows = db
    .prepare(
      `SELECT * FROM events ${whereSql} ORDER BY timestamp_ms ${sortOrder} LIMIT ? OFFSET ?`
    )
    .all(...params, limit, offset);

  return {
    events: rows.map(rowToEvent),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}

export function queryEventsForExport(filters: EventQueryFilters, maxRows = 5000): ProcessedStreamEvent[] {
  const db = getDb();
  const sortOrder = filters.sort === 'asc' ? 'ASC' : 'DESC';
  const { whereSql, params } = buildWhereClause(filters);
  const rows = db
    .prepare(`SELECT * FROM events ${whereSql} ORDER BY timestamp_ms ${sortOrder} LIMIT ?`)
    .all(...params, maxRows);
  return rows.map(rowToEvent);
}

export function getEventsSince(sinceMs: number): ProcessedStreamEvent[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM events WHERE timestamp_ms >= ? ORDER BY timestamp_ms ASC')
    .all(sinceMs);
  return rows.map(rowToEvent);
}

export function getRecentEvents(limit = 50): ProcessedStreamEvent[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM events ORDER BY timestamp_ms DESC LIMIT ?')
    .all(limit);
  return rows.map(rowToEvent);
}

export function getOverallDbCounters() {
  const db = getDb();
  const row = db
    .prepare(`
      SELECT
        COUNT(*) AS total_events,
        SUM(CASE WHEN status = 'processed' THEN 1 ELSE 0 END) AS processed_count,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
        SUM(CASE WHEN status = 'filtered' THEN 1 ELSE 0 END) AS filtered_count,
        AVG(latency_ms) AS avg_latency_ms
      FROM events
    `)
    .get();

  return {
    totalEvents: Number(row?.total_events ?? 0),
    processedCount: Number(row?.processed_count ?? 0),
    failedCount: Number(row?.failed_count ?? 0),
    filteredCount: Number(row?.filtered_count ?? 0),
    avgLatencyMs: Number(Number(row?.avg_latency_ms ?? 0).toFixed(2)),
  };
}

export function getHistoricalReportData(days = 7): HistoricalReport {
  const db = getDb();
  const cutoffMs = Date.now() - days * 24 * 60 * 60 * 1000;

  const summaryRow = db
    .prepare(`
      SELECT
        COUNT(*) AS total_events,
        SUM(CASE WHEN status = 'processed' THEN 1 ELSE 0 END) AS processed_count,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed_count,
        SUM(CASE WHEN status = 'filtered' THEN 1 ELSE 0 END) AS filtered_count,
        AVG(latency_ms) AS avg_latency_ms,
        AVG(value) AS avg_value
      FROM events
      WHERE timestamp_ms >= ?
    `)
    .get(cutoffMs);

  const totalStoredEvents = Number(summaryRow?.total_events ?? 0);
  const processedCount = Number(summaryRow?.processed_count ?? 0);
  const failedCount = Number(summaryRow?.failed_count ?? 0);
  const filteredCount = Number(summaryRow?.filtered_count ?? 0);
  const avgLatencyMs = Number(Number(summaryRow?.avg_latency_ms ?? 0).toFixed(2));
  const avgValue = Number(Number(summaryRow?.avg_value ?? 0).toFixed(2));
  const attempted = processedCount + failedCount;
  const successRate =
    attempted > 0 ? Number(((processedCount / attempted) * 100).toFixed(1)) : 100;

  const dailyRows = db
    .prepare(`
      SELECT
        substr(timestamp, 1, 10) AS date,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'processed' THEN 1 ELSE 0 END) AS processed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'filtered' THEN 1 ELSE 0 END) AS filtered,
        AVG(latency_ms) AS avg_latency_ms
      FROM events
      WHERE timestamp_ms >= ?
      GROUP BY substr(timestamp, 1, 10)
      ORDER BY date ASC
    `)
    .all(cutoffMs);

  const last24hMs = Date.now() - 24 * 60 * 60 * 1000;
  const hourlyRows = db
    .prepare(`
      SELECT
        substr(timestamp, 1, 13) || ':00' AS hour,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'processed' THEN 1 ELSE 0 END) AS processed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'filtered' THEN 1 ELSE 0 END) AS filtered,
        AVG(latency_ms) AS avg_latency_ms,
        AVG(value) AS avg_value
      FROM events
      WHERE timestamp_ms >= ?
      GROUP BY substr(timestamp, 1, 13)
      ORDER BY hour ASC
    `)
    .all(last24hMs);

  const categoryRows = db
    .prepare(`
      SELECT
        event_type AS category,
        COUNT(*) AS total,
        SUM(CASE WHEN status = 'processed' THEN 1 ELSE 0 END) AS processed,
        SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) AS failed,
        SUM(CASE WHEN status = 'filtered' THEN 1 ELSE 0 END) AS filtered,
        AVG(value) AS avg_value
      FROM events
      WHERE timestamp_ms >= ?
      GROUP BY event_type
    `)
    .all(cutoffMs);

  const categoryMap = new Map<string, Record<string, unknown>>();
  for (const row of categoryRows) {
    categoryMap.set(String(row.category), row);
  }

  const categorySummaries: CategoryDistributionItem[] = EVENT_CATEGORIES.map((cat) => {
    const row = categoryMap.get(cat);
    const count = Number(row?.total ?? 0);
    return {
      category: cat,
      count,
      processedCount: Number(row?.processed ?? 0),
      failedCount: Number(row?.failed ?? 0),
      filteredCount: Number(row?.filtered ?? 0),
      avgValue: Number(Number(row?.avg_value ?? 0).toFixed(2)),
      percentage:
        totalStoredEvents > 0
          ? Number(((count / totalStoredEvents) * 100).toFixed(1))
          : 0,
    };
  });

  const failedRows = db
    .prepare(`
      SELECT * FROM events
      WHERE status = 'failed' AND timestamp_ms >= ?
      ORDER BY timestamp_ms DESC
      LIMIT 50
    `)
    .all(cutoffMs);

  return {
    summary: {
      totalStoredEvents,
      processedCount,
      failedCount,
      filteredCount,
      avgLatencyMs,
      avgValue,
      successRate,
    },
    dailyCounts: dailyRows.map((r) => ({
      date: String(r.date),
      total: Number(r.total ?? 0),
      processed: Number(r.processed ?? 0),
      failed: Number(r.failed ?? 0),
      filtered: Number(r.filtered ?? 0),
      avgLatencyMs: Number(Number(r.avg_latency_ms ?? 0).toFixed(2)),
    })),
    hourlyStats: hourlyRows.map((r) => ({
      hour: String(r.hour),
      total: Number(r.total ?? 0),
      processed: Number(r.processed ?? 0),
      failed: Number(r.failed ?? 0),
      filtered: Number(r.filtered ?? 0),
      avgLatencyMs: Number(Number(r.avg_latency_ms ?? 0).toFixed(2)),
      avgValue: Number(Number(r.avg_value ?? 0).toFixed(2)),
    })),
    categorySummaries,
    failedEvents: failedRows.map(rowToEvent),
  };
}

export function getProcessingRulesFromDb(): ProcessingRules {
  const db = getDb();
  const row = db.prepare('SELECT rules_json FROM processing_rules WHERE id = 1').get();
  if (!row) {
    saveProcessingRulesToDb(DEFAULT_PROCESSING_RULES);
    return { ...DEFAULT_PROCESSING_RULES };
  }
  const parsed = safeParseJson<Partial<ProcessingRules>>(row.rules_json, {});
  return {
    ...DEFAULT_PROCESSING_RULES,
    ...parsed,
  };
}

export function saveProcessingRulesToDb(rules: ProcessingRules): ProcessingRules {
  const db = getDb();
  const merged: ProcessingRules = {
    ...DEFAULT_PROCESSING_RULES,
    ...rules,
  };
  db.prepare(`
    INSERT INTO processing_rules (id, rules_json, updated_at)
    VALUES (1, ?, ?)
    ON CONFLICT(id) DO UPDATE SET rules_json = excluded.rules_json, updated_at = excluded.updated_at
  `).run(JSON.stringify(merged), new Date().toISOString());
  return merged;
}

export function clearAllEventsFromDb(): number {
  const db = getDb();
  const res = db.prepare('DELETE FROM events').run();
  return Number(res.changes);
}

export function getDatabaseDiagnostics() {
  const db = getDb();
  const countRow = db.prepare('SELECT COUNT(*) AS count FROM events').get();
  let sizeBytes = 0;
  try {
    if (fs.existsSync(env.dbPath)) {
      sizeBytes = fs.statSync(env.dbPath).size;
    }
  } catch {
    sizeBytes = 0;
  }
  return {
    dbPath: env.dbPath,
    totalRows: Number(countRow?.count ?? 0),
    sizeBytes,
  };
}
