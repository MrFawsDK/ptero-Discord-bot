import { describe, expect, test } from 'bun:test';

import { buildStatusText } from '../src/bot/views.ts';

describe('server views', () => {
  test('buildStatusText prioritizes suspended state', () => {
    expect(buildStatusText(true, 'running')).toBe('🔴 Suspended');
  });

  test('buildStatusText returns readable running states', () => {
    expect(buildStatusText(false, 'running')).toBe('🟢 Online');
    expect(buildStatusText(false, 'starting')).toBe('🟡 Starting');
    expect(buildStatusText(false, 'stopping')).toBe('🟡 Stopping');
    expect(buildStatusText(false, 'offline')).toBe('🔴 Offline');
  });
});
