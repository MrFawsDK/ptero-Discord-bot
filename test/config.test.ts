import { describe, expect, test } from 'bun:test';

import { parseEggEnvironment, parseIntegerEnv } from '../src/config/env.ts';

describe('config parsing', () => {
  test('parseIntegerEnv accepts valid positive integer', () => {
    process.env.TEST_INTEGER = '42';
    expect(parseIntegerEnv('TEST_INTEGER')).toBe(42);
    delete process.env.TEST_INTEGER;
  });

  test('parseEggEnvironment rejects invalid json', () => {
    expect(() => parseEggEnvironment('{invalid-json}')).toThrow(
      'PTERO_EGG_ENVIRONMENT must be valid JSON.',
    );
  });

  test('parseEggEnvironment returns defaults when empty', () => {
    expect(parseEggEnvironment(undefined)).toEqual({
      JS_FILE: 'index.js',
      AUTO_UPDATE: '0',
      GIT_ADDRESS: '',
      USERNAME: '',
      ACCESS_TOKEN: '',
    });
  });
});
