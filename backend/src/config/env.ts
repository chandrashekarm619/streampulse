import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  corsOrigin:
    process.env.CORS_ORIGIN ||
    (process.env.NODE_ENV === 'production' || process.env.RENDER === 'true'
      ? '*'
      : 'http://localhost:5173,http://127.0.0.1:5173'),
  dbPath: path.resolve(process.cwd(), process.env.DB_PATH || './data/streampulse.db'),
  autoStartStream: (process.env.AUTO_START_STREAM ?? 'true').toLowerCase() === 'true',
  eventIntervalMinMs: Math.max(100, Number(process.env.EVENT_INTERVAL_MIN_MS || 500)),
  eventIntervalMaxMs: Math.max(200, Number(process.env.EVENT_INTERVAL_MAX_MS || 1000)),
};
