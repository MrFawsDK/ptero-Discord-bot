'use strict';

const db    = require('../database/db');
const ptero = require('../pterodactyl/api');
const { log } = require('./logger');

const INACTIVE_DAYS   = 30;
const INACTIVE_MS     = INACTIVE_DAYS * 24 * 60 * 60 * 1000;
const CHECK_INTERVAL  = 6 * 60 * 60 * 1000;

async function runInactivityCheck() {
  const now     = Date.now();
  const cutoff  = Math.floor((now - INACTIVE_MS) / 1000);
  const records = db.getAllServers();

  for (const record of records) {
    try {
      const server = await ptero.getServer(record.ptero_server_id);
      if (server.suspended) continue;

      const resources = await ptero.getServerResources(server.uuid).catch(() => null);
      const isRunning = resources?.current_state === 'running' || resources?.current_state === 'starting';

      if (isRunning) {
        db.touchServer(record.ptero_server_uuid);
        continue;
      }

      const reference = record.last_active_at ?? record.created_at;
      if (reference > cutoff) continue;

      await ptero.suspendServer(record.ptero_server_id);
      await log(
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
  runInactivityCheck();
  setInterval(runInactivityCheck, CHECK_INTERVAL);
}

module.exports = { startInactivityChecker };
