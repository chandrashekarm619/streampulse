import { EventEmitter } from 'events';
import {
  clearAllEventsFromDb,
  getProcessingRulesFromDb,
  getRecentEvents,
  insertEvent,
  saveProcessingRulesToDb,
} from '../database/db.js';
import { generateRawEvent } from '../generators/eventGenerator.js';
import { StreamProcessingEngine } from '../processors/pipeline.js';
import {
  LiveStatsSnapshot,
  ProcessedStreamEvent,
  ProcessingRules,
  StreamState,
} from '../types/events.js';
import { computeLiveStatsSnapshot } from './analyticsService.js';

export class StreamManager extends EventEmitter {
  private engine: StreamProcessingEngine;
  private streamState: StreamState = 'stopped';
  private timer: NodeJS.Timeout | null = null;
  private startedAtMs: number = Date.now();
  private lastEventAt: string | null = null;
  private recentBuffer: ProcessedStreamEvent[] = [];
  private seenIds: Set<string> = new Set();

  constructor() {
    super();
    const rules = getProcessingRulesFromDb();
    this.engine = new StreamProcessingEngine(rules);

    // Pre-populate recent in-memory buffer from SQLite
    const recent = getRecentEvents(80);
    this.recentBuffer = recent;
    for (const ev of recent) {
      this.seenIds.add(ev.eventId);
    }
    if (recent.length > 0) {
      this.lastEventAt = recent[0].timestamp;
    }

    this.engine.on('processed', (processedEvent: ProcessedStreamEvent) => {
      if (this.seenIds.has(processedEvent.eventId)) {
        return;
      }
      this.seenIds.add(processedEvent.eventId);
      if (this.seenIds.size > 5000) {
        const first = this.seenIds.values().next().value;
        if (first) this.seenIds.delete(first);
      }

      insertEvent(processedEvent);
      this.lastEventAt = processedEvent.timestamp;

      this.recentBuffer.unshift(processedEvent);
      if (this.recentBuffer.length > 100) {
        this.recentBuffer.pop();
      }

      this.emit('event', processedEvent);
    });
  }

  private scheduleNextEvent() {
    if (this.streamState !== 'running') {
      return;
    }
    const rules = this.engine.getRules();
    const minMs = Math.max(100, rules.intervalMinMs);
    const maxMs = Math.max(minMs, rules.intervalMaxMs);
    const delay = Math.floor(minMs + Math.random() * (maxMs - minMs));

    this.timer = setTimeout(() => {
      if (this.streamState === 'running') {
        const raw = generateRawEvent();
        this.engine.ingest(raw);
        this.scheduleNextEvent();
      }
    }, delay);
  }

  private clearTimer() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  public start(): StreamState {
    if (this.streamState === 'running') {
      return this.streamState;
    }
    this.clearTimer();
    this.streamState = 'running';
    this.engine.setStreamState('running');
    this.emit('status', this.streamState);

    // Emit one immediately for snappy UX, then schedule continuous stream
    const raw = generateRawEvent();
    this.engine.ingest(raw);
    this.scheduleNextEvent();
    return this.streamState;
  }

  public pause(): StreamState {
    this.clearTimer();
    if (this.streamState !== 'running') {
      return this.streamState;
    }
    this.streamState = 'paused';
    this.engine.setStreamState('paused');
    this.emit('status', this.streamState);
    return this.streamState;
  }

  public resume(): StreamState {
    if (this.streamState === 'running') {
      return this.streamState;
    }
    this.clearTimer();
    this.streamState = 'running';
    this.engine.setStreamState('running');
    this.emit('status', this.streamState);

    const raw = generateRawEvent();
    this.engine.ingest(raw);
    this.scheduleNextEvent();
    return this.streamState;
  }

  public stop(): StreamState {
    this.clearTimer();
    this.streamState = 'stopped';
    this.engine.setStreamState('stopped');
    this.emit('status', this.streamState);
    return this.streamState;
  }

  public getState(): StreamState {
    return this.streamState;
  }

  public getRules(): ProcessingRules {
    return this.engine.getRules();
  }

  public updateRules(partial: Partial<ProcessingRules>): ProcessingRules {
    const current = this.engine.getRules();
    const next: ProcessingRules = {
      ...current,
      ...partial,
      intervalMinMs: Math.max(100, Number(partial.intervalMinMs ?? current.intervalMinMs)),
      intervalMaxMs: Math.max(
        Math.max(100, Number(partial.intervalMinMs ?? current.intervalMinMs)),
        Number(partial.intervalMaxMs ?? current.intervalMaxMs)
      ),
      simulateFailureRate: Math.min(
        0.5,
        Math.max(0, Number(partial.simulateFailureRate ?? current.simulateFailureRate))
      ),
    };
    const saved = saveProcessingRulesToDb(next);
    this.engine.updateRules(saved);
    this.emit('rules', saved);
    return saved;
  }

  public getRecentEvents(limit = 50): ProcessedStreamEvent[] {
    return this.recentBuffer.slice(0, limit);
  }

  public clearBuffer() {
    this.recentBuffer = [];
    this.emit('bufferCleared');
  }

  public resetDatabase(): number {
    const deleted = clearAllEventsFromDb();
    this.recentBuffer = [];
    this.seenIds.clear();
    this.lastEventAt = null;
    this.emit('bufferCleared');
    return deleted;
  }

  public getLiveStats(): LiveStatsSnapshot {
    return computeLiveStatsSnapshot({
      streamState: this.streamState,
      uptimeSeconds: Math.floor((Date.now() - this.startedAtMs) / 1000),
      lastEventAt: this.lastEventAt,
      pipelineStages: this.engine.getStageStats(),
    });
  }
}
