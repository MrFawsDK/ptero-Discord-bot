import 'dotenv/config';

import { getConfig, validateConfig } from './config/env.ts';
import { repository } from './database/repository.ts';
import { startBot } from './bot/client.ts';
import { startHttpServer } from './http/server.ts';
import { startInactivityChecker } from './utils/inactivity-checker.ts';
import { logError, logInfo } from './utils/logger.ts';

export async function startApplication(): Promise<void> {
  validateConfig();
  getConfig();
  repository.countUsers();

  const server = startHttpServer();

  try {
    await startBot();
    startInactivityChecker();
    logInfo('Application started');
  } catch (error) {
    server.close();
    logError('Application failed to start', error);
    throw error;
  }
}
