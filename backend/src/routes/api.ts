import { Router, Request, Response } from 'express';
import {
  getDatabaseDiagnostics,
  getHistoricalReportData,
  queryEvents,
  queryEventsForExport,
} from '../database/db.js';
import { seedHistoricalDataIfEmpty } from '../database/seed.js';
import {
  computeWindowAnalytics,
  formatEventsAsCsv,
} from '../services/analyticsService.js';
import { StreamManager } from '../services/streamManager.js';
import { AnalyticsWindow } from '../types/events.js';

export function createApiRouter(streamManager: StreamManager): Router {
  const router = Router();

  // GET /api/health
  router.get('/health', (_req: Request, res: Response) => {
    const diagnostics = getDatabaseDiagnostics();
    res.json({
      status: 'ok',
      service: 'StreamPulse API',
      timestamp: new Date().toISOString(),
      streamState: streamManager.getState(),
      database: diagnostics,
    });
  });

  // GET /api/stats
  router.get('/stats', (_req: Request, res: Response) => {
    res.json(streamManager.getLiveStats());
  });

  // GET /api/events
  router.get('/events', (req: Request, res: Response) => {
    try {
      const result = queryEvents({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        source: typeof req.query.source === 'string' ? req.query.source : undefined,
        startTime: typeof req.query.startTime === 'string' ? req.query.startTime : undefined,
        endTime: typeof req.query.endTime === 'string' ? req.query.endTime : undefined,
        sort: req.query.sort === 'asc' ? 'asc' : 'desc',
        page: req.query.page ? Number(req.query.page) : 1,
        limit: req.query.limit ? Number(req.query.limit) : 20,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'Failed to query events', detail: String(err) });
    }
  });

  // GET /api/events/export (CSV download)
  router.get('/events/export', (req: Request, res: Response) => {
    try {
      const events = queryEventsForExport({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        source: typeof req.query.source === 'string' ? req.query.source : undefined,
        startTime: typeof req.query.startTime === 'string' ? req.query.startTime : undefined,
        endTime: typeof req.query.endTime === 'string' ? req.query.endTime : undefined,
        sort: req.query.sort === 'asc' ? 'asc' : 'desc',
      });
      const csv = formatEventsAsCsv(events);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="streampulse-events-${new Date().toISOString().slice(0, 10)}.csv"`
      );
      res.send(csv);
    } catch (err) {
      res.status(500).json({ error: 'Failed to export events CSV', detail: String(err) });
    }
  });

  // GET /api/analytics?window=1m|5m|15m|1h
  router.get('/analytics', (req: Request, res: Response) => {
    const rawWindow = String(req.query.window || '5m');
    const validWindows: AnalyticsWindow[] = ['1m', '5m', '15m', '1h'];
    const window: AnalyticsWindow = validWindows.includes(rawWindow as AnalyticsWindow)
      ? (rawWindow as AnalyticsWindow)
      : '5m';

    res.json(computeWindowAnalytics(window));
  });

  // GET /api/analytics/history
  router.get('/analytics/history', (req: Request, res: Response) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days || 7)));
    res.json(getHistoricalReportData(days));
  });

  // GET /api/analytics/history/export (CSV summary & daily/hourly report)
  router.get('/analytics/history/export', (req: Request, res: Response) => {
    const days = Math.min(30, Math.max(1, Number(req.query.days || 7)));
    const report = getHistoricalReportData(days);

    const lines: string[] = [];
    lines.push('SECTION,METRIC_OR_PERIOD,TOTAL,PROCESSED,FAILED,FILTERED,AVG_LATENCY_MS,AVG_VALUE_OR_RATE');
    lines.push(
      `SUMMARY,Last ${days} Days,${report.summary.totalStoredEvents},${report.summary.processedCount},${report.summary.failedCount},${report.summary.filteredCount},${report.summary.avgLatencyMs},${report.summary.successRate}%`
    );

    for (const d of report.dailyCounts) {
      lines.push(
        `DAILY,${d.date},${d.total},${d.processed},${d.failed},${d.filtered},${d.avgLatencyMs},`
      );
    }
    for (const h of report.hourlyStats) {
      lines.push(
        `HOURLY,${h.hour},${h.total},${h.processed},${h.failed},${h.filtered},${h.avgLatencyMs},${h.avgValue}`
      );
    }
    for (const c of report.categorySummaries) {
      lines.push(
        `CATEGORY,${c.category},${c.count},${c.processedCount},${c.failedCount},${c.filteredCount},,${c.avgValue}`
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="streampulse-historical-report-${new Date().toISOString().slice(0, 10)}.csv"`
    );
    res.send(lines.join('\n'));
  });

  // Stream controls
  router.post('/stream/start', (_req: Request, res: Response) => {
    const state = streamManager.start();
    res.json({ state, message: 'Stream started' });
  });

  router.post('/stream/pause', (_req: Request, res: Response) => {
    const state = streamManager.pause();
    res.json({ state, message: 'Stream paused' });
  });

  router.post('/stream/resume', (_req: Request, res: Response) => {
    const state = streamManager.resume();
    res.json({ state, message: 'Stream resumed' });
  });

  router.post('/stream/stop', (_req: Request, res: Response) => {
    const state = streamManager.stop();
    res.json({ state, message: 'Stream stopped' });
  });

  router.post('/stream/clear', (_req: Request, res: Response) => {
    streamManager.clearBuffer();
    res.json({ ok: true, message: 'Live stream feed buffer cleared' });
  });

  // Processing rules
  router.get('/processing/rules', (_req: Request, res: Response) => {
    res.json(streamManager.getRules());
  });

  router.post('/processing/rules', (req: Request, res: Response) => {
    try {
      const updated = streamManager.updateRules(req.body ?? {});
      res.json(updated);
    } catch (err) {
      res.status(400).json({ error: 'Invalid processing rules payload', detail: String(err) });
    }
  });

  // Settings / diagnostics
  router.get('/settings/diagnostics', (_req: Request, res: Response) => {
    res.json({
      database: getDatabaseDiagnostics(),
      streamState: streamManager.getState(),
      rules: streamManager.getRules(),
      recentBufferSize: streamManager.getRecentEvents(100).length,
    });
  });

  router.post('/settings/reset', (req: Request, res: Response) => {
    const reseed = Boolean(req.body?.reseed);
    const deleted = streamManager.resetDatabase();
    let seeded = 0;
    if (reseed) {
      seeded = seedHistoricalDataIfEmpty();
    }
    res.json({
      ok: true,
      deletedRows: deleted,
      seededRows: seeded,
      stats: streamManager.getLiveStats(),
    });
  });

  return router;
}
