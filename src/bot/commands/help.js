'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db = require('../../database/db');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('help')
    .setDescription('Show all available commands and bot info'),

  async execute(interaction) {
    const servers = db.countServers();
    const users   = db.countUsers();
    const isRegistered = !!db.getUser(interaction.user.id);

    const embed = new EmbedBuilder()
      .setTitle('BotHost — Help')
      .setDescription(
        'A self-service hosting bot powered by **Pterodactyl**.\n' +
        'Register a free account, deploy a Node.js server, and manage it all from Discord.',
      )
      .addFields(
        {
          name: '👤 Account',
          value: [
            '`/register` — Create your Pterodactyl account and receive credentials via DM',
            '`/status` — View the live status of your server(s)',
          ].join('\n'),
        },
        {
          name: '🖥️ Server',
          value: [
            '`/create` — Deploy your free Node.js server',
            '`/servers` — List your servers and control power (Start / Stop / Restart)',
          ].join('\n'),
        },
        {
          name: '🛡️ Admin Only',
          value: [
            '`/suspend [user]` — Suspend a user\'s server(s)',
            '`/unsuspend <user>` — Unsuspend a user\'s server(s)',
          ].join('\n'),
        },
        {
          name: '📊 Stats',
          value: `\`${servers}\` server${servers !== 1 ? 's' : ''} hosted  •  \`${users}\` user${users !== 1 ? 's' : ''} registered`,
        },
        {
          name: '🔗 Support',
          value: '[FawsDevelopment Discord](https://discord.gg/sWHGnWpa2k)',
          inline: true,
        },
        {
          name: '📌 Status',
          value: isRegistered ? '✅ You are registered' : '❌ Not registered — use `/register`',
          inline: true,
        },
      )
      .setColor(0x5865f2)
      .setFooter({ text: 'Anti-abuse: max 5 power actions/min • servers suspended after 30 days inactivity' })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  },
};
