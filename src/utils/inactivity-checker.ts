import { getConfig } from '../config/env.ts';
import { serverService } from '../services/server-service.ts';
import { logWarn } from './logger.ts';

let running = false;

export function startInactivityChecker(): void {
  const tick = async () => {
    if (running) {
      logWarn('Skipping inactivity check because previous run is still active');
      return;
    }

    running = true;
    try {
      await serverService.runInactivityCheck();
    } finally {
      running = false;
    }
  };

  void tick();
  setInterval(() => {
    void tick();
  }, getConfig().abusePolicy.inactivityCheckIntervalMs);
}
