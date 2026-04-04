'use strict';

const { ActivityType } = require('discord.js');
const { log } = require('../../utils/logger');
const db = require('../../database/db');

const INTERVAL_MS = 30_000;

function setPresence(client) {
  const servers = db.countServers();
  const users   = db.countUsers();

  const statuses = [
    { type: ActivityType.Watching,  name: `${servers} server${servers !== 1 ? 's' : ''}` },
    { type: ActivityType.Watching,  name: `${users} registered user${users !== 1 ? 's' : ''}` },
    { type: ActivityType.Playing,   name: '/register to get started' },
    { type: ActivityType.Listening, name: '/servers for power controls' },
  ];

  const pick = statuses[Math.floor(Date.now() / INTERVAL_MS) % statuses.length];
  client.user.setPresence({ activities: [{ type: pick.type, name: pick.name }], status: 'online' });
}

module.exports = {
  name: 'clientReady',
  once: true,

  async execute(client) {
    console.log(`[Bot] Ready — logged in as ${client.user.tag}`);
    await log(
      '🟢 Bot Online',
      `Logged in as **${client.user.tag}**\nServing \`${client.guilds.cache.size}\` guild(s).`,
      0x57f287,
    );

    setPresence(client);
    setInterval(() => setPresence(client), INTERVAL_MS);
  },
};
