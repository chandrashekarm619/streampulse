import fs from 'fs';
import http from 'http';
import path from 'path';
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

  const rawCorsOrigins = env.corsOrigin
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const allowAllOrigins = rawCorsOrigins.includes('*');

  const isOriginAllowed = (origin?: string): boolean => {
    if (!origin) return true; // non-browser / curl / same-origin server requests
    if (allowAllOrigins) return true;

    const normalized = origin.replace(/\/+$/, '');
    if (rawCorsOrigins.includes(normalized)) return true;

    // Always allow standard deployed frontend hosts and local Vite dev ports
    try {
      const { protocol, hostname } = new URL(normalized);
      if (
        (protocol === 'http:' || protocol === 'https:') &&
        (hostname === 'localhost' ||
          hostname === '127.0.0.1' ||
          hostname.endsWith('.onrender.com') ||
          hostname.endsWith('.vercel.app') ||
          hostname.endsWith('.netlify.app'))
      ) {
        return true;
      }
    } catch {
      return false;
    }

    return false;
  };

  const corsOptions: cors.CorsOptions = {
    origin: (origin, callback) => {
      if (isOriginAllowed(origin)) {
        callback(null, true);
      } else {
        callback(new Error(`Origin ${origin} not allowed by CORS`));
      }
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
  };

  const app = express();
  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));
  app.use(express.json());

  const server = http.createServer(app);
  const io = new SocketIOServer(server, {
    cors: {
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Origin ${origin} not allowed by Socket.IO CORS`));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  const streamManager = new StreamManager();
  setupSocketHandlers(io, streamManager);

  app.use('/api', createApiRouter(streamManager));

  // Serve built React frontend in production (single-service deployment such as Render)
  const frontendDistPath = path.resolve(process.cwd(), '../frontend/dist');
  const frontendIndexHtml = path.join(frontendDistPath, 'index.html');
  const shouldServeFrontend =
    (env.nodeEnv === 'production' || process.env.SERVE_FRONTEND === 'true') &&
    fs.existsSync(frontendIndexHtml);

  if (shouldServeFrontend) {
    app.use(express.static(frontendDistPath));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
        return next();
      }
      res.sendFile(frontendIndexHtml);
    });
    console.log('[StreamPulse] Serving production frontend from', frontendDistPath);
  }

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
