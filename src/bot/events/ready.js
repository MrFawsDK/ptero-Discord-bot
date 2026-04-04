'use strict';

const { ActivityType } = require('discord.js');
const { log } = require('../../utils/logger');
const db = require('../../database/db');

const INTERVAL_MS = 20_000;
let tick = 0;

function setPresence(client) {
  const servers = db.countServers();
  const users   = db.countUsers();
  const uptimeMins = Math.floor(process.uptime() / 60);
  const uptimeText = uptimeMins < 60
    ? `${uptimeMins}m uptime`
    : `${Math.floor(uptimeMins / 60)}h ${uptimeMins % 60}m uptime`;

  const statuses = [
    { type: ActivityType.Watching,  name: `${servers} hosted server${servers !== 1 ? 's' : ''}` },
    { type: ActivityType.Watching,  name: `${users} registered user${users !== 1 ? 's' : ''}` },
    { type: ActivityType.Playing,   name: 'use /help to get started' },
    { type: ActivityType.Listening, name: '/register • /create • /servers' },
    { type: ActivityType.Watching,  name: uptimeText },
  ];

  const pick = statuses[tick % statuses.length];
  tick++;

  client.user.setPresence({
    activities: [{ type: pick.type, name: pick.name }],
    status: 'online',
  });
}

module.exports = {
  name: 'clientReady',
  once: true,

  async execute(client) {
    console.log(`[Bot] Ready — logged in as ${client.user.tag}`);
    await log(
      '🟢 Bot Online',
      `Logged in as **${client.user.tag}**\nServing \`${client.guilds.cache.size}\` guild(s).\n` +
      `**Users:** \`${db.countUsers()}\`  •  **Servers:** \`${db.countServers()}\``,
      0x57f287,
    );

    setPresence(client);
    setInterval(() => setPresence(client), INTERVAL_MS);
  },
};
