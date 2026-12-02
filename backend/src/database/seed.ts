import { getDb, getOverallDbCounters, insertEvent, getProcessingRulesFromDb } from '../database/db.js';
import { generateRawEvent } from '../generators/eventGenerator.js';
import { processSingleEventSync } from '../processors/pipeline.js';

export function seedHistoricalDataIfEmpty(): number {
  const { totalEvents } = getOverallDbCounters();
  if (totalEvents > 0) {
    return 0;
  }

  const db = getDb();
  const rules = getProcessingRulesFromDb();
  const now = Date.now();
  const seededCount = 320;

  db.exec('BEGIN TRANSACTION');
  try {
    for (let i = 0; i < seededCount; i++) {
      // Spread events across the past 72 hours, with denser density in the last 24h & 1h
      let ageMs: number;
      if (i < 45) {
        // Last 55 minutes (excluding the last 2 seconds)
        ageMs = 2000 + Math.floor(Math.random() * 55 * 60 * 1000);
      } else if (i < 180) {
        // Last 24 hours
        ageMs = Math.floor(Math.random() * 24 * 60 * 60 * 1000);
      } else {
        // 1 to 4 days ago
        ageMs = (24 + Math.random() * 72) * 60 * 60 * 1000;
      }

      const raw = generateRawEvent(now - ageMs);
      const processed = processSingleEventSync(raw, rules);
      insertEvent(processed);
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return seededCount;
}
