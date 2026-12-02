import http from 'http';
import express from 'express';
import cors from 'cors';
import { Server as SocketIOServer } from 'socket.io';
import { env } from './config/env.js';
import { getDb } from './database/db.js';
import { seedHistoricalDataIfEmpty } from './database/seed.js';
import { createApiRouter } from './routes/api.js';
import { StreamManager } from './services/streamManager.js';
import { setupSocketHandlers } from './sockets/socketHandler.js';

function bootstrap() {
  // Initialize SQLite & seed initial sample history if empty
  getDb();
  const seededCount = seedHistoricalDataIfEmpty();
  if (seededCount > 0) {
    console.log(`[StreamPulse] Seeded ${seededCount} historical sample events into SQLite.`);
  }

  const app = express();
  app.use(
    cors({
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      credentials: true,
    })
  );
  app.use(express.json());

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: env.corsOrigin.split(',').map((s) => s.trim()),
      methods: ['GET', 'POST'],
    },
  });

  const streamManager = new StreamManager();
  setupSocketHandlers(io, streamManager);

  app.use('/api', createApiRouter(streamManager));

  server.listen(env.port, () => {
    console.log(`[StreamPulse] Backend listening on http://localhost:${env.port}`);
    if (env.autoStartStream) {
      streamManager.start();
      console.log('[StreamPulse] Auto-started real-time event stream.');
    }
  });

  const shutdown = () => {
    console.log('\n[StreamPulse] Shutting down gracefully...');
    streamManager.stop();
    io.close();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap();
