import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/services/api';
import { getSocket } from '@/services/socket';
import {
  LiveStatsSnapshot,
  ProcessedStreamEvent,
  ProcessingRules,
  StreamState,
  ToastMessage,
} from '@/types';

export type ConnectionStatus = 'connected' | 'connecting' | 'disconnected';

export function useStreamSocket() {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>('connecting');
  const [stats, setStats] = useState<LiveStatsSnapshot | null>(null);
  const [liveEvents, setLiveEvents] = useState<ProcessedStreamEvent[]>([]);
  const [rules, setRules] = useState<ProcessingRules | null>(null);
  const [streamState, setStreamState] = useState<StreamState>('stopped');
  const [maxFeedSize, setMaxFeedSize] = useState<number>(100);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [actionLoading, setActionLoading] = useState<boolean>(false);

  const maxFeedRef = useRef(maxFeedSize);
  maxFeedRef.current = maxFeedSize;

  const addToast = useCallback(
    (toast: Omit<ToastMessage, 'id'>) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-4), { ...toast, id }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const refreshInitialData = useCallback(async () => {
    try {
      const [statsRes, eventsRes, rulesRes] = await Promise.all([
        api.getStats(),
        api.getEvents({ limit: 50, sort: 'desc' }),
        api.getProcessingRules(),
      ]);
      setStats(statsRes);
      setStreamState(statsRes.streamState);
      setRules(rulesRes);
      setLiveEvents(eventsRes.events);
    } catch (err) {
      console.error('Initial load error:', err);
    }
  }, []);

  useEffect(() => {
    refreshInitialData();

    const socket = getSocket();

    const onConnect = () => {
      setConnectionStatus('connected');
    };

    const onDisconnect = () => {
      setConnectionStatus('disconnected');
    };

    const onConnectError = () => {
      setConnectionStatus('disconnected');
    };

    const onInit = (payload: {
      stats: LiveStatsSnapshot;
      recentEvents: ProcessedStreamEvent[];
      rules: ProcessingRules;
      streamState: StreamState;
    }) => {
      setConnectionStatus('connected');
      setStats(payload.stats);
      setRules(payload.rules);
      setStreamState(payload.streamState);
      setLiveEvents((prev) => {
        const merged = new Map<string, ProcessedStreamEvent>();
        for (const ev of payload.recentEvents) {
          merged.set(ev.eventId, ev);
        }
        for (const ev of prev) {
          if (!merged.has(ev.eventId)) {
            merged.set(ev.eventId, ev);
          }
        }
        return Array.from(merged.values())
          .sort((a, b) => b.timestampMs - a.timestampMs)
          .slice(0, maxFeedRef.current);
      });
    };

    const onEvent = (event: ProcessedStreamEvent) => {
      setLiveEvents((prev) => {
        if (prev.some((e) => e.eventId === event.eventId)) {
          return prev;
        }
        return [event, ...prev].slice(0, maxFeedRef.current);
      });
    };

    const onStats = (snapshot: LiveStatsSnapshot) => {
      setStats(snapshot);
      setStreamState(snapshot.streamState);
    };

    const onStatus = (payload: { state: StreamState }) => {
      setStreamState(payload.state);
    };

    const onRules = (nextRules: ProcessingRules) => {
      setRules(nextRules);
    };

    const onCleared = () => {
      setLiveEvents([]);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);
    socket.on('stream:init', onInit);
    socket.on('stream:event', onEvent);
    socket.on('stream:stats', onStats);
    socket.on('stream:status', onStatus);
    socket.on('stream:rules', onRules);
    socket.on('stream:cleared', onCleared);

    if (socket.connected) {
      setConnectionStatus('connected');
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      socket.off('stream:init', onInit);
      socket.off('stream:event', onEvent);
      socket.off('stream:stats', onStats);
      socket.off('stream:status', onStatus);
      socket.off('stream:rules', onRules);
      socket.off('stream:cleared', onCleared);
    };
  }, [refreshInitialData]);

  const startStream = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await api.startStream();
      setStreamState(res.state);
      addToast({
        title: 'Stream Started',
        description: res.message || 'Real-time event ingestion is active.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addToast({ title: 'Failed to start stream', description: msg, variant: 'error' });
    } finally {
      setActionLoading(false);
    }
  }, [addToast]);

  const pauseStream = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await api.pauseStream();
      setStreamState(res.state);
      addToast({
        title: res.state === 'paused' ? 'Stream Paused' : `Stream is ${res.state}`,
        description:
          res.state === 'paused'
            ? 'Event generator paused. Pipeline remains ready.'
            : res.message || 'Stream state updated.',
        variant: 'warning',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addToast({ title: 'Failed to pause stream', description: msg, variant: 'error' });
    } finally {
      setActionLoading(false);
    }
  }, [addToast]);

  const resumeStream = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await api.resumeStream();
      setStreamState(res.state);
      addToast({
        title: 'Stream Resumed',
        description: res.message || 'Event flow resumed.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addToast({ title: 'Failed to resume stream', description: msg, variant: 'error' });
    } finally {
      setActionLoading(false);
    }
  }, [addToast]);

  const stopStream = useCallback(async () => {
    setActionLoading(true);
    try {
      const res = await api.stopStream();
      setStreamState(res.state);
      addToast({
        title: 'Stream Stopped',
        description: res.message || 'Event ingestion halted.',
        variant: 'info',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      addToast({ title: 'Failed to stop stream', description: msg, variant: 'error' });
    } finally {
      setActionLoading(false);
    }
  }, [addToast]);

  const clearFeed = useCallback(async () => {
    try {
      await api.clearStreamBuffer();
      setLiveEvents([]);
      addToast({ title: 'Live Feed Cleared', description: 'Live stream table cleared (historical DB retained).', variant: 'info' });
    } catch (err) {
      addToast({ title: 'Failed to clear feed', description: String(err), variant: 'error' });
    }
  }, [addToast]);

  const updateRules = useCallback(
    async (partial: Partial<ProcessingRules>) => {
      setActionLoading(true);
      try {
        const updated = await api.updateProcessingRules(partial);
        setRules(updated);
        addToast({
          title: 'Processing Rules Updated',
          description: 'Stream pipeline rules applied immediately.',
          variant: 'success',
        });
        return updated;
      } catch (err) {
        addToast({ title: 'Failed to update rules', description: String(err), variant: 'error' });
        throw err;
      } finally {
        setActionLoading(false);
      }
    },
    [addToast]
  );

  return {
    connectionStatus,
    stats,
    liveEvents,
    rules,
    streamState,
    maxFeedSize,
    setMaxFeedSize,
    toasts,
    addToast,
    dismissToast,
    actionLoading,
    startStream,
    pauseStream,
    resumeStream,
    stopStream,
    clearFeed,
    updateRules,
    refreshInitialData,
  };
}
