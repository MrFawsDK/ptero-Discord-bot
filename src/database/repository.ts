import Database from 'better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';

import type { ServerRecord, UserRecord } from '../domain/types.ts';

export interface Repository {
  getUser(discordId: string): UserRecord | undefined;
  createUser(discordId: string, pteroUserId: number): void;
  getServers(discordId: string): ServerRecord[];
  getAllServers(): ServerRecord[];
  getServerByUuid(uuid: string): ServerRecord | undefined;
  createServer(discordId: string, pteroServerId: number, pteroServerUuid: string): void;
  touchServer(uuid: string): void;
  countUsers(): number;
  countServers(): number;
  acquireLock(lockKey: string): boolean;
  releaseLock(lockKey: string): void;
}

const dataDir = path.join(process.cwd(), 'data');
fs.mkdirSync(dataDir, { recursive: true });

const database = new Database(path.join(dataDir, 'bot.db'));
database.pragma('journal_mode = WAL');

database.exec(`
  CREATE TABLE IF NOT EXISTS users (
    discord_id TEXT PRIMARY KEY,
    ptero_user_id INTEGER NOT NULL,
    registered_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS servers (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id TEXT NOT NULL,
    ptero_server_id INTEGER NOT NULL UNIQUE,
    ptero_server_uuid TEXT NOT NULL UNIQUE,
    created_at INTEGER NOT NULL DEFAULT (unixepoch()),
    last_active_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS operation_locks (
    lock_key TEXT PRIMARY KEY,
    acquired_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE INDEX IF NOT EXISTS idx_servers_discord ON servers (discord_id);
  CREATE UNIQUE INDEX IF NOT EXISTS idx_servers_discord_unique ON servers (discord_id);
`);

const statements = {
  getUser: database.prepare(
    'SELECT discord_id as discordId, ptero_user_id as pteroUserId, registered_at as registeredAt FROM users WHERE discord_id = ?',
  ),
  insertUser: database.prepare('INSERT INTO users (discord_id, ptero_user_id) VALUES (?, ?)'),
  getServers: database.prepare(
    'SELECT id, discord_id as discordId, ptero_server_id as pteroServerId, ptero_server_uuid as pteroServerUuid, created_at as createdAt, last_active_at as lastActiveAt FROM servers WHERE discord_id = ? ORDER BY created_at ASC',
  ),
  getAllServers: database.prepare(
    'SELECT id, discord_id as discordId, ptero_server_id as pteroServerId, ptero_server_uuid as pteroServerUuid, created_at as createdAt, last_active_at as lastActiveAt FROM servers ORDER BY created_at ASC',
  ),
  getServerByUuid: database.prepare(
    'SELECT id, discord_id as discordId, ptero_server_id as pteroServerId, ptero_server_uuid as pteroServerUuid, created_at as createdAt, last_active_at as lastActiveAt FROM servers WHERE ptero_server_uuid = ?',
  ),
  insertServer: database.prepare(
    'INSERT INTO servers (discord_id, ptero_server_id, ptero_server_uuid) VALUES (?, ?, ?)',
  ),
  touchServer: database.prepare(
    'UPDATE servers SET last_active_at = unixepoch() WHERE ptero_server_uuid = ?',
  ),
  countUsers: database.prepare('SELECT COUNT(*) as total FROM users'),
  countServers: database.prepare('SELECT COUNT(*) as total FROM servers'),
  acquireLock: database.prepare('INSERT INTO operation_locks (lock_key) VALUES (?)'),
  releaseLock: database.prepare('DELETE FROM operation_locks WHERE lock_key = ?'),
};

export const repository: Repository = {
  getUser(discordId) {
    return statements.getUser.get(discordId) as UserRecord | undefined;
  },
  createUser(discordId, pteroUserId) {
    statements.insertUser.run(discordId, pteroUserId);
  },
  getServers(discordId) {
    return statements.getServers.all(discordId) as ServerRecord[];
  },
  getAllServers() {
    return statements.getAllServers.all() as ServerRecord[];
  },
  getServerByUuid(uuid) {
    return statements.getServerByUuid.get(uuid) as ServerRecord | undefined;
  },
  createServer(discordId, pteroServerId, pteroServerUuid) {
    statements.insertServer.run(discordId, pteroServerId, pteroServerUuid);
  },
  touchServer(uuid) {
    statements.touchServer.run(uuid);
  },
  countUsers() {
    return (statements.countUsers.get() as { total: number }).total;
  },
  countServers() {
    return (statements.countServers.get() as { total: number }).total;
  },
  acquireLock(lockKey) {
    try {
      statements.acquireLock.run(lockKey);
      return true;
    } catch (error) {
      const sqliteError = error as { code?: string };
      if (
        sqliteError.code === 'SQLITE_CONSTRAINT_PRIMARYKEY' ||
        sqliteError.code === 'SQLITE_CONSTRAINT_UNIQUE'
      ) {
        return false;
      }
      throw error;
    }
  },
  releaseLock(lockKey) {
    statements.releaseLock.run(lockKey);
  },
};
