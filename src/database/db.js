'use strict';

const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'bot.db'));

db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    discord_id    TEXT    PRIMARY KEY,
    ptero_user_id INTEGER NOT NULL,
    registered_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS servers (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    discord_id       TEXT    NOT NULL,
    ptero_server_id  INTEGER NOT NULL UNIQUE,
    ptero_server_uuid TEXT   NOT NULL UNIQUE,
    created_at       INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE INDEX IF NOT EXISTS idx_servers_discord ON servers (discord_id);
`);

(function migrateServersTable() {
  const cols = db.prepare("PRAGMA table_info(servers)").all().map(c => c.name);
  if (cols.includes('id')) return; // already migrated

  db.exec(`
    ALTER TABLE servers RENAME TO servers_v1;

    CREATE TABLE servers (
      id               INTEGER PRIMARY KEY AUTOINCREMENT,
      discord_id       TEXT    NOT NULL,
      ptero_server_id  INTEGER NOT NULL UNIQUE,
      ptero_server_uuid TEXT   NOT NULL UNIQUE,
      created_at       INTEGER NOT NULL DEFAULT (unixepoch())
    );

    CREATE INDEX IF NOT EXISTS idx_servers_discord ON servers (discord_id);

    INSERT INTO servers (discord_id, ptero_server_id, ptero_server_uuid, created_at)
      SELECT discord_id, ptero_server_id, ptero_server_uuid, created_at FROM servers_v1;

    DROP TABLE servers_v1;
  `);
})();

// ── Prepared statements ────────────────────────────────────────────────────
const stmts = {
  getUser:          db.prepare('SELECT * FROM users   WHERE discord_id = ?'),
  insertUser:       db.prepare('INSERT INTO users   (discord_id, ptero_user_id) VALUES (?, ?)'),
  getServers:       db.prepare('SELECT * FROM servers WHERE discord_id = ? ORDER BY created_at ASC'),
  getServerByUuid:  db.prepare('SELECT * FROM servers WHERE ptero_server_uuid = ?'),
  insertServer:     db.prepare('INSERT INTO servers (discord_id, ptero_server_id, ptero_server_uuid) VALUES (?, ?, ?)'),
};

module.exports = {
  getUser(discordId) {
    return stmts.getUser.get(discordId);
  },

  createUser(discordId, pteroUserId) {
    stmts.insertUser.run(discordId, pteroUserId);
  },

  getServers(discordId) {
    return stmts.getServers.all(discordId);
  },

  getServerByUuid(uuid) {
    return stmts.getServerByUuid.get(uuid);
  },

  createServer(discordId, pteroServerId, pteroServerUuid) {
    stmts.insertServer.run(discordId, pteroServerId, pteroServerUuid);
  },
};
