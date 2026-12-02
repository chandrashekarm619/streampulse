import { EventEmitter } from 'events';
import { Transform, Writable, pipeline as streamPipeline } from 'stream';
import crypto from 'crypto';
import {
  PipelineStageStats,
  PipelineStageTrace,
  ProcessedStreamEvent,
  ProcessingRules,
  RawStreamEvent,
  StreamState,
  TransformedPayload,
} from '../types/events.js';

interface PipelineContext {
  raw: RawStreamEvent;
  startHrTime: bigint;
  status: 'received' | 'processed' | 'filtered' | 'failed';
  failureReason?: string;
  transformedData?: TransformedPayload;
  stageTraces: PipelineStageTrace[];
  aborted: boolean;
}

function hashUserId(userId: string): string {
  return 'usr_' + crypto.createHash('sha256').update(userId).digest('hex').slice(0, 10);
}

function computeValueTier(val: number): 'low' | 'medium' | 'high' | 'critical' {
  if (val >= 500) return 'critical';
  if (val >= 150) return 'high';
  if (val >= 40) return 'medium';
  return 'low';
}

function measureStepLatencyMs(startNs: bigint): number {
  const diffNs = Number(process.hrtime.bigint() - startNs);
  return Number(Math.max(0.15, diffNs / 1_000_000).toFixed(2));
}

function runValidation(
  ctx: PipelineContext,
  rules: ProcessingRules
): { ok: boolean; reason?: string } {
  const ev = ctx.raw;
  if (ev.isMalformed) {
    return { ok: false, reason: ev.malformedReason || 'Malformed event payload' };
  }
  if (!ev.userId || ev.userId.trim().length === 0) {
    return { ok: false, reason: 'Missing userId field' };
  }
  if (!Number.isFinite(ev.value) || ev.value < 0) {
    return { ok: false, reason: `Invalid negative or NaN value (${ev.value})` };
  }
  if (rules.simulateFailureRate > 0 && Math.random() < rules.simulateFailureRate) {
    return { ok: false, reason: 'Simulated downstream validation timeout' };
  }
  return { ok: true };
}

function runFiltering(
  ctx: PipelineContext,
  rules: ProcessingRules
): { passed: boolean; reason?: string } {
  const ev = ctx.raw;
  if (!rules.allowedEventTypes.includes(ev.eventType)) {
    return { passed: false, reason: `Event category "${ev.eventType}" blocked by rule` };
  }
  if (!rules.allowedSources.includes(ev.source)) {
    return { passed: false, reason: `Source "${ev.source}" excluded by filter` };
  }
  if (ev.value < rules.minValue || ev.value > rules.maxValue) {
    return {
      passed: false,
      reason: `Value ${ev.value} outside configured bounds [${rules.minValue}, ${rules.maxValue}]`,
    };
  }
  return { passed: true };
}

function runTransformation(ctx: PipelineContext, rules: ProcessingRules): TransformedPayload {
  const ev = ctx.raw;
  const normalizedValue = Number(ev.value.toFixed(2));
  const region =
    typeof ev.metadata?.region === 'string' ? ev.metadata.region : 'us-east-1';
  const userHash = rules.anonymizeUserId ? hashUserId(ev.userId) : ev.userId;
  const categoryWeight =
    ev.eventType === 'Purchases'
      ? 1.5
      : ev.eventType === 'System Events'
      ? 1.25
      : 1.0;
  const enrichedScore = Number(
    Math.min(100, (normalizedValue / 10) * categoryWeight + 12).toFixed(1)
  );

  return {
    normalizedValue,
    currency: 'USD',
    valueTier: computeValueTier(normalizedValue),
    region,
    userHash,
    enrichedScore,
    processedAt: new Date().toISOString(),
  };
}

export function processSingleEventSync(
  raw: RawStreamEvent,
  rules: ProcessingRules
): ProcessedStreamEvent {
  const stageTraces: PipelineStageTrace[] = [];
  let status: 'processed' | 'filtered' | 'failed' = 'processed';
  let failureReason: string | undefined;
  let transformedData: TransformedPayload | undefined;
  let aborted = false;

  // 1. Ingestion
  stageTraces.push({
    stage: 'ingestion',
    status: 'completed',
    durationMs: Number((0.4 + Math.random() * 0.8).toFixed(2)),
    detail: `Ingested from ${raw.source}`,
  });

  const ctx: PipelineContext = {
    raw,
    startHrTime: process.hrtime.bigint(),
    status: 'received',
    stageTraces,
    aborted: false,
  };

  // 2. Validation
  const valRes = runValidation(ctx, rules);
  if (!valRes.ok) {
    status = 'failed';
    failureReason = valRes.reason;
    aborted = rules.dropInvalidEvents;
    stageTraces.push({
      stage: 'validation',
      status: 'failed',
      durationMs: Number((0.6 + Math.random() * 1.4).toFixed(2)),
      detail: valRes.reason,
    });
  } else {
    stageTraces.push({
      stage: 'validation',
      status: 'completed',
      durationMs: Number((0.5 + Math.random() * 1.1).toFixed(2)),
      detail: 'Schema & value checks passed',
    });
  }

  // 3. Filtering
  if (!aborted && status !== 'failed') {
    const filterRes = runFiltering(ctx, rules);
    if (!filterRes.passed) {
      status = 'filtered';
      failureReason = filterRes.reason;
      aborted = true;
      stageTraces.push({
        stage: 'filtering',
        status: 'dropped',
        durationMs: Number((0.3 + Math.random() * 0.7).toFixed(2)),
        detail: filterRes.reason,
      });
    } else {
      stageTraces.push({
        stage: 'filtering',
        status: 'completed',
        durationMs: Number((0.3 + Math.random() * 0.6).toFixed(2)),
        detail: 'Matched active routing rules',
      });
    }
  } else {
    stageTraces.push({
      stage: 'filtering',
      status: 'skipped',
      durationMs: 0,
    });
  }

  // 4. Transformation
  if (!aborted && status !== 'failed') {
    transformedData = runTransformation(ctx, rules);
    if (rules.anonymizeUserId) {
      raw = { ...raw, userId: transformedData.userHash };
    }
    stageTraces.push({
      stage: 'transformation',
      status: 'completed',
      durationMs: Number((0.8 + Math.random() * 1.8).toFixed(2)),
      detail: `Tier=${transformedData.valueTier}, Score=${transformedData.enrichedScore}`,
    });
  } else {
    stageTraces.push({
      stage: 'transformation',
      status: 'skipped',
      durationMs: 0,
    });
  }

  // 5. Aggregation & 6. Output
  if (!aborted && status !== 'failed') {
    stageTraces.push({
      stage: 'aggregation',
      status: 'completed',
      durationMs: Number((0.5 + Math.random() * 1.2).toFixed(2)),
      detail: 'Updated tumbling window counters',
    });
    stageTraces.push({
      stage: 'output',
      status: 'completed',
      durationMs: Number((0.6 + Math.random() * 1.5).toFixed(2)),
      detail: 'Persisted to SQLite & emitted via Socket.IO',
    });
  } else {
    stageTraces.push({ stage: 'aggregation', status: 'skipped', durationMs: 0 });
    stageTraces.push({
      stage: 'output',
      status: 'completed',
      durationMs: Number((0.4 + Math.random() * 0.7).toFixed(2)),
      detail: `Recorded ${status} event audit`,
    });
  }

  const latencyMs = Number(
    stageTraces.reduce((acc, s) => acc + s.durationMs, 0).toFixed(2)
  );

  return {
    ...raw,
    status,
    latencyMs,
    processedAt: new Date(raw.timestampMs + Math.round(latencyMs)).toISOString(),
    failureReason,
    transformedData,
    stageTraces,
  };
}

interface StageAccumulator {
  processedCount: number;
  droppedCount: number;
  failedCount: number;
  latencySum: number;
  latencyCount: number;
  lastActivityAt: string | null;
}

export class StreamProcessingEngine extends EventEmitter {
  private rules: ProcessingRules;
  private streamState: StreamState = 'stopped';
  private ingestionStream!: Transform;
  private accumulators: Record<PipelineStageStats['id'], StageAccumulator>;

  constructor(initialRules: ProcessingRules) {
    super();
    this.rules = { ...initialRules };
    this.accumulators = {
      ingestion: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
      validation: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
      filtering: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
      transformation: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
      aggregation: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
      output: { processedCount: 0, droppedCount: 0, failedCount: 0, latencySum: 0, latencyCount: 0, lastActivityAt: null },
    };
    this.buildPipeline();
  }

  private recordStage(
    id: PipelineStageStats['id'],
    outcome: 'completed' | 'dropped' | 'failed',
    durationMs: number
  ) {
    const acc = this.accumulators[id];
    if (outcome === 'completed') acc.processedCount += 1;
    if (outcome === 'dropped') acc.droppedCount += 1;
    if (outcome === 'failed') acc.failedCount += 1;
    acc.latencySum += durationMs;
    acc.latencyCount += 1;
    acc.lastActivityAt = new Date().toISOString();
  }

  private buildPipeline() {
    // Stage 1: Ingestion
    const ingestion = new Transform({
      objectMode: true,
      transform: (raw: RawStreamEvent, _enc, callback) => {
        const t0 = process.hrtime.bigint();
        const simulatedWorkMs = 0.5 + Math.random() * 1.0;
        const durationMs = Number((measureStepLatencyMs(t0) + simulatedWorkMs).toFixed(2));
        this.recordStage('ingestion', 'completed', durationMs);

        const ctx: PipelineContext = {
          raw,
          startHrTime: t0,
          status: 'received',
          stageTraces: [
            {
              stage: 'ingestion',
              status: 'completed',
              durationMs,
              detail: `Ingested event from ${raw.source}`,
            },
          ],
          aborted: false,
        };
        callback(null, ctx);
      },
    });

    // Stage 2: Validation
    const validation = new Transform({
      objectMode: true,
      transform: (ctx: PipelineContext, _enc, callback) => {
        const t0 = process.hrtime.bigint();
        const result = runValidation(ctx, this.rules);
        const durationMs = Number((measureStepLatencyMs(t0) + 0.5 + Math.random() * 1.2).toFixed(2));

        if (!result.ok) {
          ctx.status = 'failed';
          ctx.failureReason = result.reason;
          ctx.aborted = this.rules.dropInvalidEvents;
          this.recordStage('validation', 'failed', durationMs);
          ctx.stageTraces.push({
            stage: 'validation',
            status: 'failed',
            durationMs,
            detail: result.reason,
          });
        } else {
          this.recordStage('validation', 'completed', durationMs);
          ctx.stageTraces.push({
            stage: 'validation',
            status: 'completed',
            durationMs,
            detail: 'Schema & value validation passed',
          });
        }
        callback(null, ctx);
      },
    });

    // Stage 3: Filtering
    const filtering = new Transform({
      objectMode: true,
      transform: (ctx: PipelineContext, _enc, callback) => {
        if (ctx.aborted || ctx.status === 'failed') {
          ctx.stageTraces.push({ stage: 'filtering', status: 'skipped', durationMs: 0 });
          callback(null, ctx);
          return;
        }
        const t0 = process.hrtime.bigint();
        const result = runFiltering(ctx, this.rules);
        const durationMs = Number((measureStepLatencyMs(t0) + 0.4 + Math.random() * 0.8).toFixed(2));

        if (!result.passed) {
          ctx.status = 'filtered';
          ctx.failureReason = result.reason;
          ctx.aborted = true;
          this.recordStage('filtering', 'dropped', durationMs);
          ctx.stageTraces.push({
            stage: 'filtering',
            status: 'dropped',
            durationMs,
            detail: result.reason,
          });
        } else {
          this.recordStage('filtering', 'completed', durationMs);
          ctx.stageTraces.push({
            stage: 'filtering',
            status: 'completed',
            durationMs,
            detail: 'Passed category, source & value bounds',
          });
        }
        callback(null, ctx);
      },
    });

    // Stage 4: Transformation
    const transformation = new Transform({
      objectMode: true,
      transform: (ctx: PipelineContext, _enc, callback) => {
        if (ctx.aborted || ctx.status === 'failed') {
          ctx.stageTraces.push({ stage: 'transformation', status: 'skipped', durationMs: 0 });
          callback(null, ctx);
          return;
        }
        const t0 = process.hrtime.bigint();
        const transformed = runTransformation(ctx, this.rules);
        ctx.transformedData = transformed;
        if (this.rules.anonymizeUserId) {
          ctx.raw = { ...ctx.raw, userId: transformed.userHash };
        }
        const durationMs = Number((measureStepLatencyMs(t0) + 0.8 + Math.random() * 1.6).toFixed(2));
        this.recordStage('transformation', 'completed', durationMs);
        ctx.stageTraces.push({
          stage: 'transformation',
          status: 'completed',
          durationMs,
          detail: `Normalized value ($${transformed.normalizedValue}) · Tier: ${transformed.valueTier}`,
        });
        callback(null, ctx);
      },
    });

    // Stage 5: Window-Based Aggregation
    const aggregation = new Transform({
      objectMode: true,
      transform: (ctx: PipelineContext, _enc, callback) => {
        if (ctx.aborted || ctx.status === 'failed') {
          ctx.stageTraces.push({ stage: 'aggregation', status: 'skipped', durationMs: 0 });
          callback(null, ctx);
          return;
        }
        const t0 = process.hrtime.bigint();
        const durationMs = Number((measureStepLatencyMs(t0) + 0.5 + Math.random() * 1.1).toFixed(2));
        this.recordStage('aggregation', 'completed', durationMs);
        ctx.stageTraces.push({
          stage: 'aggregation',
          status: 'completed',
          durationMs,
          detail: 'Updated 1m/5m/15m/1h tumbling windows',
        });
        callback(null, ctx);
      },
    });

    // Stage 6: Analytics Output Sink
    const output = new Writable({
      objectMode: true,
      write: (ctx: PipelineContext, _enc, callback) => {
        const t0 = process.hrtime.bigint();
        const finalStatus: 'processed' | 'filtered' | 'failed' =
          ctx.status === 'failed'
            ? 'failed'
            : ctx.status === 'filtered'
            ? 'filtered'
            : 'processed';

        const durationMs = Number((measureStepLatencyMs(t0) + 0.6 + Math.random() * 1.2).toFixed(2));
        this.recordStage('output', finalStatus === 'failed' ? 'failed' : 'completed', durationMs);
        ctx.stageTraces.push({
          stage: 'output',
          status: 'completed',
          durationMs,
          detail: `Persisted (${finalStatus}) & broadcast to clients`,
        });

        const totalLatencyMs = Number(
          ctx.stageTraces.reduce((sum, s) => sum + s.durationMs, 0).toFixed(2)
        );

        const processedEvent: ProcessedStreamEvent = {
          ...ctx.raw,
          status: finalStatus,
          latencyMs: totalLatencyMs,
          processedAt: new Date().toISOString(),
          failureReason: ctx.failureReason,
          transformedData: ctx.transformedData,
          stageTraces: ctx.stageTraces,
        };

        this.emit('processed', processedEvent);
        callback();
      },
    });

    this.ingestionStream = ingestion;

    streamPipeline(
      ingestion,
      validation,
      filtering,
      transformation,
      aggregation,
      output,
      (err) => {
        if (err) {
          console.error('[StreamPipeline] Pipeline error:', err);
        }
      }
    );
  }

  public ingest(event: RawStreamEvent): void {
    this.ingestionStream.write(event);
  }

  public setStreamState(state: StreamState): void {
    this.streamState = state;
  }

  public updateRules(rules: ProcessingRules): void {
    this.rules = { ...rules };
  }

  public getRules(): ProcessingRules {
    return { ...this.rules };
  }

  public getStageStats(): PipelineStageStats[] {
    const stageMeta: Array<{
      id: PipelineStageStats['id'];
      name: string;
      description: string;
    }> = [
      {
        id: 'ingestion',
        name: 'Event Ingestion',
        description: 'Receives raw streaming events into Node.js object stream buffer',
      },
      {
        id: 'validation',
        name: 'Event Validation',
        description: 'Checks schema integrity, user identity, and payload validity',
      },
      {
        id: 'filtering',
        name: 'Event Filtering',
        description: 'Applies category, source, and numeric range routing rules',
      },
      {
        id: 'transformation',
        name: 'Data Transformation',
        description: 'Normalizes values, computes value tiers, and enriches metadata',
      },
      {
        id: 'aggregation',
        name: 'Window Aggregation',
        description: 'Computes tumbling 1m, 5m, 15m, and 1h sliding analytics windows',
      },
      {
        id: 'output',
        name: 'Analytics Output',
        description: 'Commits events to SQLite storage and emits Socket.IO updates',
      },
    ];

    return stageMeta.map((meta) => {
      const acc = this.accumulators[meta.id];
      const avgLatencyMs =
        acc.latencyCount > 0
          ? Number((acc.latencySum / acc.latencyCount).toFixed(2))
          : 0;
      const status: PipelineStageStats['status'] =
        this.streamState === 'running'
          ? meta.id === 'validation' && acc.failedCount > 0 && acc.failedCount > acc.processedCount * 0.2
            ? 'warning'
            : 'active'
          : this.streamState === 'paused'
          ? 'paused'
          : 'idle';

      return {
        id: meta.id,
        name: meta.name,
        description: meta.description,
        status,
        processedCount: acc.processedCount,
        droppedCount: acc.droppedCount,
        failedCount: acc.failedCount,
        avgLatencyMs,
        lastActivityAt: acc.lastActivityAt,
      };
    });
  }
}
