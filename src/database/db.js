'use strict';

const Database = require('better-sqlite3');
const path     = require('path');
const fs       = require('fs');

const dataDir = path.join(__dirname, '..', '..', 'data');
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(path.join(dataDir, 'bot.db'));

// Enable WAL mode for better concurrent read performance
db.pragma('journal_mode = WAL');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    discord_id    TEXT    PRIMARY KEY,
    ptero_user_id INTEGER NOT NULL,
    registered_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS servers (
    discord_id       TEXT PRIMARY KEY,
    ptero_server_id  INTEGER NOT NULL,
    ptero_server_uuid TEXT   NOT NULL,
    created_at       INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

// ── Prepared statements ────────────────────────────────────────────────────
const stmts = {
  getUser:      db.prepare('SELECT * FROM users   WHERE discord_id = ?'),
  insertUser:   db.prepare('INSERT INTO users   (discord_id, ptero_user_id) VALUES (?, ?)'),
  getServer:    db.prepare('SELECT * FROM servers WHERE discord_id = ?'),
  insertServer: db.prepare('INSERT INTO servers (discord_id, ptero_server_id, ptero_server_uuid) VALUES (?, ?, ?)'),
};

module.exports = {
  /** @returns {{ discord_id: string, ptero_user_id: number, registered_at: number } | undefined} */
  getUser(discordId) {
    return stmts.getUser.get(discordId);
  },

  createUser(discordId, pteroUserId) {
    stmts.insertUser.run(discordId, pteroUserId);
  },

  /** @returns {{ discord_id: string, ptero_server_id: number, ptero_server_uuid: string, created_at: number } | undefined} */
  getServer(discordId) {
    return stmts.getServer.get(discordId);
  },

  createServer(discordId, pteroServerId, pteroServerUuid) {
    stmts.insertServer.run(discordId, pteroServerId, pteroServerUuid);
  },
};
