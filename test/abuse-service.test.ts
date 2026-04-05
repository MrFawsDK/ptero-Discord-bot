import { describe, expect, test } from 'bun:test';

import { AbuseService } from '../src/services/abuse-service.ts';

describe('abuse service', () => {
  test('rate limit only trips after configured threshold', () => {
    process.env.POWER_ACTION_WINDOW_MS = '60000';
    process.env.POWER_ACTION_MAX_HITS = '2';
    process.env.INACTIVITY_DAYS = '30';
    process.env.INACTIVITY_CHECK_INTERVAL_MS = '1000';

    const service = new AbuseService();
    expect(service.hitPowerAction('user-1', 1)).toBe(false);
    expect(service.hitPowerAction('user-1', 2)).toBe(false);
    expect(service.hitPowerAction('user-1', 3)).toBe(true);
  });

  test('cutoff is based on inactivity days', () => {
    process.env.INACTIVITY_DAYS = '30';
    const service = new AbuseService();
    expect(service.getInactiveCutoff(30 * 24 * 60 * 60 * 1000 + 10_000)).toBe(10);
  });
});
