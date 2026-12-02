import {
  AnalyticsWindow,
  EventsPageResponse,
  HistoricalReport,
  LiveStatsSnapshot,
  ProcessingRules,
  StreamState,
  WindowAnalyticsResult,
} from '@/types';

const BASE_URL = import.meta.env.VITE_API_URL
  ? `${import.meta.env.VITE_API_URL}/api`
  : '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });

  if (!res.ok) {
    let detail = res.statusText;
    try {
      const body = await res.json();
      detail = body.error || body.detail || detail;
    } catch {
      // ignore parse failure
    }
    throw new Error(`API ${res.status}: ${detail}`);
  }

  return res.json() as Promise<T>;
}

export interface EventQueryParams {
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

function toQueryString(params: EventQueryParams): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== '' && v !== 'all') {
      qs.set(k, String(v));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const api = {
  getHealth: () =>
    request<{
      status: string;
      service: string;
      timestamp: string;
      streamState: StreamState;
      database: { dbPath: string; totalRows: number; sizeBytes: number };
    }>('/health'),

  getStats: () => request<LiveStatsSnapshot>('/stats'),

  getEvents: (params: EventQueryParams = {}) =>
    request<EventsPageResponse>(`/events${toQueryString(params)}`),

  getAnalytics: (window: AnalyticsWindow) =>
    request<WindowAnalyticsResult>(`/analytics?window=${window}`),

  getHistoricalReport: (days = 7) =>
    request<HistoricalReport>(`/analytics/history?days=${days}`),

  startStream: () =>
    request<{ state: StreamState; message: string }>('/stream/start', {
      method: 'POST',
    }),

  pauseStream: () =>
    request<{ state: StreamState; message: string }>('/stream/pause', {
      method: 'POST',
    }),

  resumeStream: () =>
    request<{ state: StreamState; message: string }>('/stream/resume', {
      method: 'POST',
    }),

  stopStream: () =>
    request<{ state: StreamState; message: string }>('/stream/stop', {
      method: 'POST',
    }),

  clearStreamBuffer: () =>
    request<{ ok: boolean; message: string }>('/stream/clear', {
      method: 'POST',
    }),

  getProcessingRules: () => request<ProcessingRules>('/processing/rules'),

  updateProcessingRules: (rules: Partial<ProcessingRules>) =>
    request<ProcessingRules>('/processing/rules', {
      method: 'POST',
      body: JSON.stringify(rules),
    }),

  getDiagnostics: () =>
    request<{
      database: { dbPath: string; totalRows: number; sizeBytes: number };
      streamState: StreamState;
      rules: ProcessingRules;
      recentBufferSize: number;
    }>('/settings/diagnostics'),

  resetDatabase: (reseed: boolean) =>
    request<{ ok: boolean; deletedRows: number; seededRows: number }>('/settings/reset', {
      method: 'POST',
      body: JSON.stringify({ reseed }),
    }),

  getEventsExportUrl: (params: EventQueryParams = {}) =>
    `${BASE_URL}/events/export${toQueryString(params)}`,

  getHistoryExportUrl: (days = 7) =>
    `${BASE_URL}/analytics/history/export?days=${days}`,
};
