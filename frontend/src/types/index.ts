export type EventCategory =
  | 'User Activity'
  | 'Page Views'
  | 'Purchases'
  | 'Click Events'
  | 'Login Events'
  | 'System Events';

export const EVENT_CATEGORIES: EventCategory[] = [
  'User Activity',
  'Page Views',
  'Purchases',
  'Click Events',
  'Login Events',
  'System Events',
];

export const EVENT_SOURCES = [
  'web-app',
  'mobile-ios',
  'mobile-android',
  'checkout-service',
  'auth-gateway',
  'api-edge',
] as const;

export type EventStatus = 'received' | 'processed' | 'filtered' | 'failed';

export type StreamState = 'running' | 'paused' | 'stopped';

export type NavTab =
  | 'overview'
  | 'live-stream'
  | 'stream-processing'
  | 'analytics'
  | 'event-explorer'
  | 'historical-reports'
  | 'settings';

export interface PipelineStageTrace {
  stage:
    | 'ingestion'
    | 'validation'
    | 'filtering'
    | 'transformation'
    | 'aggregation'
    | 'output';
  status: 'completed' | 'dropped' | 'failed' | 'skipped';
  durationMs: number;
  detail?: string;
}

export interface TransformedPayload {
  normalizedValue: number;
  currency: 'USD';
  valueTier: 'low' | 'medium' | 'high' | 'critical';
  region: string;
  userHash: string;
  enrichedScore: number;
  processedAt: string;
}

export interface ProcessedStreamEvent {
  eventId: string;
  timestamp: string;
  timestampMs: number;
  eventType: EventCategory;
  source: string;
  userId: string;
  value: number;
  status: EventStatus;
  latencyMs: number;
  processedAt: string;
  failureReason?: string;
  metadata: Record<string, unknown>;
  transformedData?: TransformedPayload;
  stageTraces: PipelineStageTrace[];
}

export interface ProcessingRules {
  allowedEventTypes: EventCategory[];
  allowedSources: string[];
  minValue: number;
  maxValue: number;
  dropInvalidEvents: boolean;
  anonymizeUserId: boolean;
  enrichMetadata: boolean;
  simulateFailureRate: number;
  intervalMinMs: number;
  intervalMaxMs: number;
}

export interface PipelineStageStats {
  id: 'ingestion' | 'validation' | 'filtering' | 'transformation' | 'aggregation' | 'output';
  name: string;
  description: string;
  status: 'active' | 'paused' | 'idle' | 'warning';
  processedCount: number;
  droppedCount: number;
  failedCount: number;
  avgLatencyMs: number;
  lastActivityAt: string | null;
}

export interface TimeSeriesPoint {
  time: string;
  timestampMs: number;
  received: number;
  processed: number;
  failed: number;
  filtered: number;
  eps: number;
  avgLatencyMs: number;
  avgValue: number;
}

export interface CategoryDistributionItem {
  category: EventCategory;
  count: number;
  processedCount: number;
  failedCount: number;
  filteredCount: number;
  avgValue: number;
  percentage: number;
}

export interface LiveStatsSnapshot {
  streamState: StreamState;
  totalReceived: number;
  totalProcessed: number;
  totalFiltered: number;
  totalFailed: number;
  eventsPerSecond: number;
  avgProcessingLatencyMs: number;
  successRate: number;
  uptimeSeconds: number;
  lastEventAt: string | null;
  timeSeries: TimeSeriesPoint[];
  categoryDistribution: CategoryDistributionItem[];
  pipelineStages: PipelineStageStats[];
}

export type AnalyticsWindow = '1m' | '5m' | '15m' | '1h';

export interface WindowAnalyticsResult {
  window: AnalyticsWindow;
  windowLabel: string;
  totalEvents: number;
  processedEvents: number;
  failedEvents: number;
  filteredEvents: number;
  eventsPerSecond: number;
  avgEventValue: number;
  avgProcessingLatencyMs: number;
  successPercentage: number;
  categoryDistribution: CategoryDistributionItem[];
  timeSeries: TimeSeriesPoint[];
}

export interface EventsPageResponse {
  events: ProcessedStreamEvent[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface HistoricalReport {
  summary: {
    totalStoredEvents: number;
    processedCount: number;
    failedCount: number;
    filteredCount: number;
    avgLatencyMs: number;
    avgValue: number;
    successRate: number;
  };
  dailyCounts: Array<{
    date: string;
    total: number;
    processed: number;
    failed: number;
    filtered: number;
    avgLatencyMs: number;
  }>;
  hourlyStats: Array<{
    hour: string;
    total: number;
    processed: number;
    failed: number;
    filtered: number;
    avgLatencyMs: number;
    avgValue: number;
  }>;
  categorySummaries: CategoryDistributionItem[];
  failedEvents: ProcessedStreamEvent[];
}

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
}
