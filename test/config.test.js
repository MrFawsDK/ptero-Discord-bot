'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { validateConfig } = require('../src/config');

const VALID_ENV = {
  DISCORD_TOKEN: 'token',
  LOG_CHANNEL_ID: '1234567890',
  PTERODACTYL_URL: 'https://panel.example.com',
  PTERODACTYL_API_KEY: 'ptla_example',
  PTERODACTYL_CLIENT_API_KEY: 'ptlc_example',
  PTERO_EGG_ID: '19',
  PTERO_NODE_ID: '1',
  PTERO_DOCKER_IMAGE: 'quay.io/example/node:20',
  PTERO_STARTUP: '/start.sh',
  PTERO_EGG_ENVIRONMENT: '{"JS_FILE":"index.js"}',
  SERVER_RAM_MB: '256',
};

test('validateConfig accepts a valid configuration', () => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, ...VALID_ENV };

  try {
    assert.doesNotThrow(() => validateConfig());
  } finally {
    process.env = originalEnv;
  }
});

test('validateConfig rejects missing required variables', () => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, ...VALID_ENV };
  delete process.env.PTERODACTYL_API_KEY;

  try {
    assert.throws(() => validateConfig(), /Missing required environment variables: PTERODACTYL_API_KEY/);
  } finally {
    process.env = originalEnv;
  }
});

test('validateConfig rejects invalid egg environment JSON', () => {
  const originalEnv = process.env;
  process.env = { ...originalEnv, ...VALID_ENV, PTERO_EGG_ENVIRONMENT: '{invalid-json}' };

  try {
    assert.throws(() => validateConfig(), /PTERO_EGG_ENVIRONMENT must be valid JSON/);
  } finally {
    process.env = originalEnv;
  }
});
