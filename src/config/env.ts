import { ConfigurationError } from '../domain/errors.ts';

export interface AppConfig {
  discordToken: string;
  discordClientId?: string;
  discordGuildId?: string;
  logChannelId: string;
  adminRoleId?: string;
  pterodactylUrl: string;
  pterodactylApiKey: string;
  pterodactylClientApiKey: string;
  pteroEggId: number;
  pteroNodeId: number;
  pteroDockerImage: string;
  pteroStartup: string;
  pteroEggEnvironment: Record<string, string>;
  serverResources: {
    memoryMb: number;
    diskMb: number;
    cpuPercent: number;
    ioWeight: number;
    backupLimit: number;
    allocationLimit: number;
  };
  abusePolicy: {
    powerActionWindowMs: number;
    maxPowerActions: number;
    inactivityDays: number;
    inactivityCheckIntervalMs: number;
  };
}

const requiredVariables = [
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
] as const;

function readEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new ConfigurationError(`Missing required environment variable: ${name}`);
  }
  return value;
}

export function parseIntegerEnv(name: string, fallback?: number, min = 1): number {
  const raw = process.env[name]?.trim();
  if (!raw) {
    if (fallback !== undefined) {
      return fallback;
    }
    throw new ConfigurationError(`Missing required environment variable: ${name}`);
  }

  const value = Number.parseInt(raw, 10);
  if (!Number.isInteger(value) || value < min) {
    throw new ConfigurationError(`${name} must be an integer greater than or equal to ${min}.`);
  }

  return value;
}

export function parseEggEnvironment(
  raw = process.env.PTERO_EGG_ENVIRONMENT,
): Record<string, string> {
  if (!raw) {
    return {
      JS_FILE: 'index.js',
      AUTO_UPDATE: '0',
      GIT_ADDRESS: '',
      USERNAME: '',
      ACCESS_TOKEN: '',
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new ConfigurationError('PTERO_EGG_ENVIRONMENT must be valid JSON.');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ConfigurationError('PTERO_EGG_ENVIRONMENT must be a JSON object.');
  }

  return Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => {
      if (typeof value !== 'string') {
        throw new ConfigurationError(`PTERO_EGG_ENVIRONMENT.${key} must be a string.`);
      }
      return [key, value];
    }),
  );
}

export function validateConfig(): void {
  const missing = requiredVariables.filter((name) => !process.env[name]?.trim());
  if (missing.length > 0) {
    throw new ConfigurationError(`Missing required environment variables: ${missing.join(', ')}`);
  }

  if (!/^https?:\/\/.+/i.test(readEnv('PTERODACTYL_URL'))) {
    throw new ConfigurationError('PTERODACTYL_URL must be a valid http(s) URL.');
  }

  parseIntegerEnv('PTERO_EGG_ID');
  parseIntegerEnv('PTERO_NODE_ID');
  parseIntegerEnv('SERVER_RAM_MB');
  parseEggEnvironment();
}

let cachedConfig: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (cachedConfig) {
    return cachedConfig;
  }

  validateConfig();

  cachedConfig = {
    discordToken: readEnv('DISCORD_TOKEN'),
    discordClientId: process.env.DISCORD_CLIENT_ID?.trim(),
    discordGuildId: process.env.DISCORD_GUILD_ID?.trim(),
    logChannelId: readEnv('LOG_CHANNEL_ID'),
    adminRoleId: process.env.ADMIN_ROLE_ID?.trim(),
    pterodactylUrl: readEnv('PTERODACTYL_URL'),
    pterodactylApiKey: readEnv('PTERODACTYL_API_KEY'),
    pterodactylClientApiKey: readEnv('PTERODACTYL_CLIENT_API_KEY'),
    pteroEggId: parseIntegerEnv('PTERO_EGG_ID'),
    pteroNodeId: parseIntegerEnv('PTERO_NODE_ID'),
    pteroDockerImage: readEnv('PTERO_DOCKER_IMAGE'),
    pteroStartup: readEnv('PTERO_STARTUP'),
    pteroEggEnvironment: parseEggEnvironment(),
    serverResources: {
      memoryMb: parseIntegerEnv('SERVER_RAM_MB'),
      diskMb: parseIntegerEnv('SERVER_DISK_MB', 1024),
      cpuPercent: parseIntegerEnv('SERVER_CPU_PERCENT', 25),
      ioWeight: parseIntegerEnv('SERVER_IO_WEIGHT', 500),
      backupLimit: parseIntegerEnv('SERVER_BACKUP_LIMIT', 1, 0),
      allocationLimit: parseIntegerEnv('SERVER_ALLOCATION_LIMIT', 1),
    },
    abusePolicy: {
      powerActionWindowMs: parseIntegerEnv('POWER_ACTION_WINDOW_MS', 60_000),
      maxPowerActions: parseIntegerEnv('POWER_ACTION_MAX_HITS', 5),
      inactivityDays: parseIntegerEnv('INACTIVITY_DAYS', 30),
      inactivityCheckIntervalMs: parseIntegerEnv(
        'INACTIVITY_CHECK_INTERVAL_MS',
        6 * 60 * 60 * 1000,
      ),
    },
  };

  return cachedConfig;
}
