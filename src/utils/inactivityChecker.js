'use strict';

function getDb() {
  return require('../database/db');
}

function getPtero() {
  return require('../pterodactyl/api');
}

function getLog() {
  return require('./logger').log;
}

const INACTIVE_DAYS   = 30;
const INACTIVE_MS     = INACTIVE_DAYS * 24 * 60 * 60 * 1000;
const CHECK_INTERVAL  = 6 * 60 * 60 * 1000;
let checkInProgress = false;

async function runInactivityCheck(deps = {}) {
  const dbModule = deps.db ?? getDb();
  const pteroModule = deps.ptero ?? getPtero();
  const logFn = deps.log ?? getLog();
  const now = deps.now ?? Date.now();
  const cutoff  = Math.floor((now - INACTIVE_MS) / 1000);
  const records = dbModule.getAllServers();

  for (const record of records) {
    try {
      const server = await pteroModule.getServer(record.ptero_server_id);
      if (server.suspended) continue;

      let resources;
      try {
        resources = await pteroModule.getServerResources(server.uuid);
      } catch (err) {
        console.warn(
          `[InactivityChecker] Skipping server ${record.ptero_server_id}: could not read resources:`,
          err.response?.data ?? err.message,
        );
        continue;
      }

      const isRunning = resources.current_state === 'running' || resources.current_state === 'starting';

      if (isRunning) {
        dbModule.touchServer(record.ptero_server_uuid);
        continue;
      }

      const reference = record.last_active_at ?? record.created_at;
      if (reference > cutoff) continue;

      await pteroModule.suspendServer(record.ptero_server_id);
      await logFn(
        '🚫 Server Auto-Suspended (Inactivity)',
        `**User:** <@${record.discord_id}>\n` +
        `**Server:** \`${server.name}\`\n` +
        `**Reason:** No activity detected for over ${INACTIVE_DAYS} days.`,
        0xfee75c,
      );
    } catch (err) {
      console.error(`[InactivityChecker] Error on server ${record.ptero_server_id}:`, err.message);
    }
  }
}

function startInactivityChecker() {
  const tick = async () => {
    if (checkInProgress) {
      console.warn('[InactivityChecker] Previous run is still in progress, skipping this interval.');
      return;
    }

    checkInProgress = true;
    try {
      await runInactivityCheck();
    } finally {
      checkInProgress = false;
    }
  };

  void tick();
  setInterval(() => {
    void tick();
  }, CHECK_INTERVAL);
}

module.exports = { startInactivityChecker, runInactivityCheck };
