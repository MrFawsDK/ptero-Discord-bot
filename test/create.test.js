'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const { deployServerForUser } = require('../src/bot/commands/create');

function createDbDouble() {
  const locks = new Set();
  const servers = [];

  return {
    servers,
    getServers(discordId) {
      return servers.filter(server => server.discord_id === discordId);
    },
    createServer(discordId, serverId, uuid) {
      servers.push({ discord_id: discordId, ptero_server_id: serverId, ptero_server_uuid: uuid });
    },
    acquireLock(lockKey) {
      if (locks.has(lockKey)) return false;
      locks.add(lockKey);
      return true;
    },
    releaseLock(lockKey) {
      locks.delete(lockKey);
    },
  };
}

test('deployServerForUser allows only one in-flight create per user', async () => {
  const db = createDbDouble();
  let resolveCreate;
  let createCalls = 0;

  const ptero = {
    createServer: async () => {
      createCalls++;
      await new Promise(resolve => {
        resolveCreate = resolve;
      });
      return { id: 11, uuid: 'uuid-1', name: 'test-bot' };
    },
    deleteServer: async () => {},
  };

  const firstPromise = deployServerForUser({
    discordId: 'user-1',
    username: 'Tester',
    user: { ptero_user_id: 42 },
    dbModule: db,
    pteroModule: ptero,
    logFn: async () => {},
  });

  await Promise.resolve();

  await assert.rejects(
    deployServerForUser({
      discordId: 'user-1',
      username: 'Tester',
      user: { ptero_user_id: 42 },
      dbModule: db,
      pteroModule: ptero,
      logFn: async () => {},
    }),
    error => error.code === 'LOCKED',
  );

  resolveCreate();
  await firstPromise;

  assert.equal(createCalls, 1);
  assert.equal(db.servers.length, 1);
});

test('deployServerForUser cleans up remote server when local persistence fails', async () => {
  const db = {
    acquireLock: () => true,
    releaseLock: () => {},
    getServers: () => [],
    createServer() {
      const err = new Error('unique constraint');
      err.code = 'SQLITE_CONSTRAINT_UNIQUE';
      throw err;
    },
  };

  const deletedIds = [];
  const ptero = {
    async createServer() {
      return { id: 99, uuid: 'uuid-cleanup', name: 'cleanup-bot' };
    },
    async deleteServer(serverId) {
      deletedIds.push(serverId);
    },
  };

  await assert.rejects(
    deployServerForUser({
      discordId: 'user-2',
      username: 'Cleanup',
      user: { ptero_user_id: 77 },
      dbModule: db,
      pteroModule: ptero,
      logFn: async () => {},
    }),
    /unique constraint/,
  );

  assert.deepEqual(deletedIds, [99]);
});
