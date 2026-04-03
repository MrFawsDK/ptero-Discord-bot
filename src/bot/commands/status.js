'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

/** Map suspension + live power state to a display string. */
function buildStatusText(suspended, currentState) {
  if (suspended) return '🔴 Suspended';
  switch (currentState) {
    case 'running':  return '🟢 Online';
    case 'starting': return '🟡 Starting';
    case 'stopping': return '🟡 Stopping';
    default:         return '🔴 Offline';
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Show the status of your server'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const discordId = interaction.user.id;

    if (!db.getUser(discordId)) {
      return interaction.editReply({ content: 'You need to register first. Use `/register`.' });
    }

    const serverRecords = db.getServers(discordId);
    if (!serverRecords.length) {
      return interaction.editReply({
        content: 'You do not have a server yet. Use `/create` to deploy one.',
      });
    }

    try {
      const results = await Promise.all(
        serverRecords.map(async r => {
          const server    = await ptero.getServer(r.ptero_server_id);
          const resources = await ptero.getServerResources(server.uuid).catch(() => null);
          return { server, resources };
        }),
      );

      const embed = new EmbedBuilder()
        .setTitle('Server Status')
        .setColor(0x5865f2)
        .setTimestamp();

      for (const { server, resources } of results) {
        const statusText = buildStatusText(server.suspended, resources?.current_state);
        embed.addFields({
          name:  server.name,
          value: `Status: ${statusText}  •  RAM: ${server.limits.memory} MB  •  CPU: ${server.limits.cpu}%  •  Disk: ${server.limits.disk} MB\nUUID: \`${server.uuid}\``,
        });
      }

      const serverNames = results.map(({ server }) => `\`${server.name}\``).join(', ');
      await log(
        '🔍 Status Checked',
        `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
        `**Servers:** ${serverNames}`,
        0x5865f2,
      );

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/status]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your server status. Please try again later.',
      });
    }
  },
};
