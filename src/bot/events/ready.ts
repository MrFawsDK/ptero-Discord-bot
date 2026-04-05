import { ActivityType, type Client } from 'discord.js';

import { repository } from '../../database/repository.ts';
import { logAudit } from '../../utils/logger.ts';
import type { BotEvent } from '../types.ts';

let tick = 0;

function setPresence(client: Client) {
  const uptimeMinutes = Math.floor(process.uptime() / 60);
  const activities = [
    { type: ActivityType.Watching, name: `${repository.countServers()} hosted server(s)` },
    { type: ActivityType.Watching, name: `${repository.countUsers()} registered user(s)` },
    { type: ActivityType.Playing, name: 'use /help to get started' },
    { type: ActivityType.Listening, name: '/register • /create • /servers' },
    { type: ActivityType.Watching, name: `${uptimeMinutes}m uptime` },
  ];

  const activity = activities[tick % activities.length]!;
  tick += 1;

  client.user?.setPresence({
    activities: [{ type: activity.type, name: activity.name }],
    status: 'online',
  });
}

export const readyEvent: BotEvent<'clientReady'> = {
  name: 'clientReady',
  once: true,
  async execute(client) {
    console.log(`[bot] Ready as ${client.user.tag}`);
    await logAudit(
      '🟢 Bot Online',
      `Logged in as **${client.user.tag}**\nServing \`${client.guilds.cache.size}\` guild(s).\n**Users:** \`${repository.countUsers()}\` • **Servers:** \`${repository.countServers()}\``,
      0x57f287,
    );

    setPresence(client);
    setInterval(() => setPresence(client), 20_000);
  },
};
