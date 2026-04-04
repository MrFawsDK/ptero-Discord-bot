'use strict';

const REQUIRED_ENV_VARS = [
  'DISCORD_TOKEN',
  'LOG_CHANNEL_ID',
  'PTERODACTYL_URL',
  'PTERODACTYL_API_KEY',
  'PTERODACTYL_CLIENT_API_KEY',
  'PTERO_EGG_ID',
  'PTERO_NODE_ID',
  'PTERO_DOCKER_IMAGE',
  'PTERO_STARTUP',
  'SERVER_RAM_MB',
];

function parseIntegerEnv(name) {
  const raw = process.env[name];
  const value = Number.parseInt(raw, 10);

  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return value;
}

function parseEggEnvironment(raw) {
  if (!raw) {
    return {
      JS_FILE:      'index.js',
      AUTO_UPDATE:  '0',
      GIT_ADDRESS:  '',
      USERNAME:     '',
      ACCESS_TOKEN: '',
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('PTERO_EGG_ENVIRONMENT must be valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('PTERO_EGG_ENVIRONMENT must be a JSON object.');
  }

  return parsed;
}

function validateConfig() {
  const missing = REQUIRED_ENV_VARS.filter(name => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (!/^https?:\/\/.+/i.test(process.env.PTERODACTYL_URL)) {
    throw new Error('PTERODACTYL_URL must be a valid http(s) URL.');
  }

  parseIntegerEnv('PTERO_EGG_ID');
  parseIntegerEnv('PTERO_NODE_ID');
  parseIntegerEnv('SERVER_RAM_MB');
  parseEggEnvironment(process.env.PTERO_EGG_ENVIRONMENT);
}

module.exports = { validateConfig, parseEggEnvironment, parseIntegerEnv };
