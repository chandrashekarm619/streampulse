import { Server as SocketIOServer, Socket } from 'socket.io';
import { StreamManager } from '../services/streamManager.js';
import { ProcessedStreamEvent, ProcessingRules, StreamState } from '../types/events.js';

export function setupSocketHandlers(io: SocketIOServer, streamManager: StreamManager) {
  io.on('connection', (socket: Socket) => {
    socket.emit('stream:init', {
      stats: streamManager.getLiveStats(),
      recentEvents: streamManager.getRecentEvents(50),
      rules: streamManager.getRules(),
      streamState: streamManager.getState(),
    });

    socket.on('stream:request_stats', () => {
      socket.emit('stream:stats', streamManager.getLiveStats());
    });
  });

  streamManager.on('event', (event: ProcessedStreamEvent) => {
    io.emit('stream:event', event);
    io.emit('stream:stats', streamManager.getLiveStats());
  });

  streamManager.on('status', (state: StreamState) => {
    io.emit('stream:status', { state });
    io.emit('stream:stats', streamManager.getLiveStats());
  });

  streamManager.on('rules', (rules: ProcessingRules) => {
    io.emit('stream:rules', rules);
    io.emit('stream:stats', streamManager.getLiveStats());
  });

  streamManager.on('bufferCleared', () => {
    io.emit('stream:cleared');
    io.emit('stream:stats', streamManager.getLiveStats());
  });

  // Periodic heartbeat stats push every 3s when paused/stopped so time windows advance naturally
  setInterval(() => {
    if (io.engine.clientsCount > 0 && streamManager.getState() !== 'running') {
      io.emit('stream:stats', streamManager.getLiveStats());
    }
  }, 3000);
}
