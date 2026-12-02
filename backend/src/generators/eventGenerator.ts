import { v4 as uuidv4 } from 'uuid';
import {
  EVENT_CATEGORIES,
  EVENT_SOURCES,
  EventCategory,
  RawStreamEvent,
} from '../types/events.js';

const REGIONS = ['us-east-1', 'us-west-2', 'eu-central-1', 'ap-southeast-1', 'ap-south-1'];
const BROWSERS = ['Chrome 134', 'Safari 18', 'Firefox 135', 'Edge 134', 'Mobile App'];
const PAGES = ['/dashboard', '/pricing', '/checkout', '/products/stream-pro', '/docs/api', '/account'];
const PLANS = ['starter', 'growth', 'enterprise'];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randomBetween(min: number, max: number): number {
  return Number((min + Math.random() * (max - min)).toFixed(2));
}

function weightedCategory(): EventCategory {
  const r = Math.random();
  if (r < 0.24) return 'Page Views';
  if (r < 0.44) return 'User Activity';
  if (r < 0.62) return 'Click Events';
  if (r < 0.77) return 'Purchases';
  if (r < 0.90) return 'Login Events';
  return 'System Events';
}

function sourceForCategory(category: EventCategory): string {
  switch (category) {
    case 'Purchases':
      return Math.random() < 0.7 ? 'checkout-service' : pickRandom(EVENT_SOURCES);
    case 'Login Events':
      return Math.random() < 0.7 ? 'auth-gateway' : pickRandom(EVENT_SOURCES);
    case 'System Events':
      return Math.random() < 0.7 ? 'api-edge' : 'checkout-service';
    default:
      return pickRandom(['web-app', 'mobile-ios', 'mobile-android', 'api-edge']);
  }
}

function valueForCategory(category: EventCategory): number {
  switch (category) {
    case 'Purchases':
      return randomBetween(19, 950);
    case 'User Activity':
      return randomBetween(5, 120);
    case 'Page Views':
      return randomBetween(1, 45);
    case 'Click Events':
      return randomBetween(1, 30);
    case 'Login Events':
      return randomBetween(10, 60);
    case 'System Events':
      return randomBetween(20, 300);
  }
}

function buildMetadata(category: EventCategory): Record<string, unknown> {
  const base = {
    region: pickRandom(REGIONS),
    client: pickRandom(BROWSERS),
    traceId: uuidv4().slice(0, 12),
  };

  switch (category) {
    case 'Purchases':
      return { ...base, plan: pickRandom(PLANS), items: Math.ceil(Math.random() * 4), paymentMethod: 'card' };
    case 'Page Views':
      return { ...base, path: pickRandom(PAGES), referrer: 'direct', loadTimeMs: Math.round(randomBetween(45, 420)) };
    case 'Click Events':
      return { ...base, elementId: `btn-${Math.ceil(Math.random() * 12)}`, path: pickRandom(PAGES) };
    case 'Login Events':
      return { ...base, mfaVerified: Math.random() > 0.15, authMethod: Math.random() > 0.3 ? 'oauth2' : 'password' };
    case 'System Events':
      return { ...base, cpuLoad: randomBetween(12, 88), memoryPct: randomBetween(30, 84), workerNode: `node-${Math.ceil(Math.random() * 4)}` };
    case 'User Activity':
    default:
      return { ...base, action: pickRandom(['scroll', 'filter', 'export', 'search', 'share']), sessionSec: Math.round(randomBetween(15, 900)) };
  }
}

export function generateRawEvent(customTimestampMs?: number): RawStreamEvent {
  const timestampMs = customTimestampMs ?? Date.now();
  const timestamp = new Date(timestampMs).toISOString();
  const eventType = weightedCategory();
  const source = sourceForCategory(eventType);
  const userNum = 1000 + Math.floor(Math.random() * 450);

  // ~4% chance of generating a malformed event to exercise the validation stage
  const isMalformed = Math.random() < 0.04;
  const malformedReasons = [
    'Missing required userId attribute',
    'Negative numeric payload value',
    'Schema checksum mismatch in event header',
  ];
  const malformedReason = isMalformed ? pickRandom(malformedReasons) : undefined;
  const value =
    isMalformed && malformedReason === 'Negative numeric payload value'
      ? -randomBetween(1, 50)
      : valueForCategory(eventType);

  return {
    eventId: `EVT-${uuidv4().slice(0, 8).toUpperCase()}`,
    timestamp,
    timestampMs,
    eventType: EVENT_CATEGORIES.includes(eventType) ? eventType : 'User Activity',
    source,
    userId: isMalformed && malformedReason === 'Missing required userId attribute' ? '' : `usr_${userNum}`,
    value,
    status: 'received',
    metadata: buildMetadata(eventType),
    isMalformed,
    malformedReason,
  };
}
