import { EmbedBuilder, MessageFlags, SlashCommandBuilder } from 'discord.js';

import { getConfig } from '../../config/env.ts';
import { repository } from '../../database/repository.ts';
import type { SlashCommand } from '../types.ts';

export const helpCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all available commands and bot info'),
  async execute(interaction) {
    const config = getConfig();
    const embed = new EmbedBuilder()
      .setTitle('BotHost — Help')
      .setDescription(
        'A self-service hosting bot powered by **Pterodactyl**.\nRegister a free account, deploy a Node.js server, and manage it all from Discord.',
      )
      .addFields(
        {
          name: '👤 Account',
          value:
            '`/register` — Create your Pterodactyl account and receive credentials via DM\n`/status` — View the live status of your server(s)',
        },
        {
          name: '🖥️ Server',
          value:
            '`/create` — Deploy your free Node.js server\n`/servers` — List your servers and control power',
        },
        {
          name: '🛡️ Admin Only',
          value:
            '`/suspend [user]` — Suspend a user server\n`/unsuspend <user>` — Unsuspend a user server',
        },
        {
          name: '📊 Stats',
          value: `\`${repository.countServers()}\` server(s) hosted • \`${repository.countUsers()}\` user(s) registered`,
        },
        {
          name: '📌 Status',
          value: repository.getUser(interaction.user.id)
            ? '✅ You are registered'
            : '❌ Not registered — use `/register`',
        },
      )
      .setFooter({
        text: `Anti-abuse: max ${config.abusePolicy.maxPowerActions} power actions / ${Math.floor(config.abusePolicy.powerActionWindowMs / 1000)}s • inactivity suspend after ${config.abusePolicy.inactivityDays} days`,
      })
      .setColor(0x5865f2)
      .setTimestamp();

    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
