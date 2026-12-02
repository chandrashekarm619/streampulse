# StreamPulse – Stream Processing & Real-Time Analytics ## Live Demo

https://streampulse-1.onrender.com

StreamPulse is a full-stack real-time stream processing and analytics SaaS application built with **React, TypeScript, Vite, Tailwind CSS, Recharts, Framer Motion, Node.js, Express, Socket.IO, and SQLite**.

It demonstrates an end-to-end streaming architecture where continuously generated telemetry events flow through a multi-stage Node.js `stream` processing pipeline, persist into SQLite, and broadcast over Socket.IO to a responsive live analytics dashboard.

---

## Architecture Overview

```
[Event Generator (500-1000ms)]
         │
         ▼
[Node.js Stream Processing Engine]
  1. Event Ingestion     (Transform Stream)
  2. Event Validation    (Schema & integrity checks)
  3. Event Filtering     (Category, source, value bounds)
  4. Data Transformation (Value normalization, tiering, user hashing)
  5. Window Aggregation  (1m, 5m, 15m, 1h tumbling windows)
  6. Analytics Output    (SQLite WAL persistence + Socket.IO emit)
         │                         │
         ▼                         ▼
   [SQLite Database]        [Socket.IO + REST API]
                                   │
                                   ▼
                        [React + Recharts Dashboard]
```

---

## Project Structure

```text
streampulse/
  package.json
  README.md
  frontend/
    .env.example
    package.json
    vite.config.ts
    src/
      charts/       # Recharts live & historical visualizations
      components/   # UI primitives, KPI cards, pipeline diagram, event modal
      hooks/        # Socket.IO state hook & theme hook
      layouts/      # Responsive SaaS sidebar & topbar shell
      pages/        # Overview, Live Stream, Processing, Analytics, Explorer, Reports, Settings
      services/     # REST API client & Socket.IO singleton
      types/        # Shared TypeScript interfaces
  backend/
    .env.example
    package.json
    src/
      config/       # Environment configuration
      database/     # SQLite schema, WAL setup, query helpers & initial seed
      generators/   # Continuous simulated event producer
      processors/   # 6-stage Node.js Transform/Writable stream pipeline
      routes/       # Express REST API endpoints & CSV export
      services/     # Stream manager & time-window analytics calculator
      sockets/      # Socket.IO real-time event & stats emitter
      types/        # Backend TypeScript definitions
```

---

## Prerequisites

- **Node.js 22.5+ or 24+/26+** (uses built-in `node:sqlite`, zero native C++ build tools required)
- **npm 10+**

---

## Installation & Local Execution

### 1. Install Dependencies

From the project root (`streampulse/`):

```bash
npm run install:all
```

Or install each workspace individually:

```bash
cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment Variables

Copy the example environment files if needed (default `.env` files are already included for local development):

**`backend/.env`**
```env
PORT=4000
NODE_ENV=development
CORS_ORIGIN=http://localhost:5173
DB_PATH=./data/streampulse.db
AUTO_START_STREAM=true
EVENT_INTERVAL_MIN_MS=500
EVENT_INTERVAL_MAX_MS=1000
```

**`frontend/.env`**
```env
VITE_API_URL=http://localhost:4000
VITE_SOCKET_URL=http://localhost:4000
```

### 3. Run in Development Mode

Start the backend server (port `4000`):

```bash
cd backend
npm run dev
```

In a second terminal, start the frontend Vite dev server (port `5173`):

```bash
cd frontend
npm run dev
```

Open `http://localhost:5173` in your browser.

On first launch, StreamPulse automatically creates `./data/streampulse.db`, seeds 320 sample historical events across recent days/hours, and starts emitting live events every 500–1000ms.

---

## Production Build & Deployment

### Build Both Applications

```bash
cd backend && npm run build
cd ../frontend && npm run build
```

### Deploying to Render (Single Free Web Service)

StreamPulse includes a [`render.yaml`](./render.yaml) Blueprint and production static serving so both the Express + Socket.IO backend and the built React frontend run from a single Render Web Service (no CORS or cross-origin WebSocket issues).

1. On [Render](https://dashboard.render.com/), click **New + → Blueprint** (or **New + → Web Service**) and connect `chandrashekarm619/streampulse`.
2. If creating a **Web Service** manually, use:
   - **Runtime**: `Node`
   - **Build Command**: `npm run render:build`
   - **Start Command**: `npm run render:start`
   - **Health Check Path**: `/api/health`
   - **Environment Variables**:
     - `NODE_ENV=production`
     - `NODE_VERSION=22`
     - `CORS_ORIGIN=*`
     - `DB_PATH=./data/streampulse.db`
     - `AUTO_START_STREAM=true`
     - `EVENT_INTERVAL_MIN_MS=500`
     - `EVENT_INTERVAL_MAX_MS=1000`

### Running in Production Manually

1. **Build**: `npm run build`
2. **Start**: Set `NODE_ENV=production` and run `npm start` (Express serves the API, Socket.IO, and `frontend/dist/` on `PORT`).

---

## REST API Reference

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Service health check & SQLite diagnostics |
| `GET` | `/api/stats` | Live KPI counters, 2m series, category breakdown, pipeline stage metrics |
| `GET` | `/api/events` | Searchable, filterable, paginated events (`search`, `category`, `status`, `startTime`, `endTime`, `sort`, `page`, `limit`) |
| `GET` | `/api/events/export` | Download filtered events as CSV |
| `GET` | `/api/analytics?window=1m\|5m\|15m\|1h` | Time-windowed real-time analytics |
| `GET` | `/api/analytics/history?days=7` | SQLite historical daily, hourly, category & failed event reports |
| `GET` | `/api/analytics/history/export?days=7` | Download historical summary report as CSV |
| `POST` | `/api/stream/start` | Start the real-time event producer |
| `POST` | `/api/stream/pause` | Pause event generation |
| `POST` | `/api/stream/resume` | Resume event generation |
| `POST` | `/api/stream/stop` | Stop the event producer |
| `POST` | `/api/stream/clear` | Clear the live feed buffer |
| `GET` | `/api/processing/rules` | Fetch active stream processing rules |
| `POST` | `/api/processing/rules` | Update & persist stream processing rules |
| `GET` | `/api/settings/diagnostics` | SQLite row count, DB size, and stream state |
| `POST` | `/api/settings/reset` | Wipe or reset & reseed sample historical events |

---

## Real-Time Socket.IO Events

- `stream:init` — Initial snapshot (`stats`, `recentEvents`, `rules`, `streamState`) sent on connect
- `stream:event` — Emitted for each newly processed event
- `stream:stats` — Updated live KPI snapshot & chart series
- `stream:status` — Stream state changes (`running` | `paused` | `stopped`)
- `stream:rules` — Broadcast when processing rules change
- `stream:cleared` — Broadcast when live feed buffer is cleared
