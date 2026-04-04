'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { runInactivityCheck } = require('../src/utils/inactivityChecker');

test('runInactivityCheck skips suspension when resource lookup fails', async () => {
  const touched = [];
  const suspended = [];
  const logMessages = [];
  const now = Date.UTC(2026, 3, 4);
  const oldTimestamp = Math.floor((now - (31 * 24 * 60 * 60 * 1000)) / 1000);

  const db = {
    getAllServers: () => [{
      discord_id: 'user-1',
      ptero_server_id: 123,
      ptero_server_uuid: 'uuid-1',
      created_at: oldTimestamp,
      last_active_at: oldTimestamp,
    }],
    touchServer: uuid => touched.push(uuid),
  };

  const ptero = {
    async getServer() {
      return { uuid: 'uuid-1', name: 'Server 1', suspended: false };
    },
    async getServerResources() {
      throw new Error('timeout');
    },
    async suspendServer(serverId) {
      suspended.push(serverId);
    },
  };

  await runInactivityCheck({
    db,
    ptero,
    log: async (...args) => logMessages.push(args),
    now,
  });

  assert.deepEqual(touched, []);
  assert.deepEqual(suspended, []);
  assert.deepEqual(logMessages, []);
});

test('runInactivityCheck suspends confirmed inactive offline servers', async () => {
  const suspended = [];
  const logMessages = [];
  const now = Date.UTC(2026, 3, 4);
  const oldTimestamp = Math.floor((now - (31 * 24 * 60 * 60 * 1000)) / 1000);

  const db = {
    getAllServers: () => [{
      discord_id: 'user-2',
      ptero_server_id: 456,
      ptero_server_uuid: 'uuid-2',
      created_at: oldTimestamp,
      last_active_at: oldTimestamp,
    }],
    touchServer: () => {
      throw new Error('touchServer should not be called for offline server');
    },
  };

  const ptero = {
    async getServer() {
      return { uuid: 'uuid-2', name: 'Server 2', suspended: false };
    },
    async getServerResources() {
      return { current_state: 'offline' };
    },
    async suspendServer(serverId) {
      suspended.push(serverId);
    },
  };

  await runInactivityCheck({
    db,
    ptero,
    log: async (...args) => logMessages.push(args),
    now,
  });

  assert.deepEqual(suspended, [456]);
  assert.equal(logMessages.length, 1);
  assert.match(logMessages[0][0], /Auto-Suspended/);
});
