'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

function buildStatusText(suspended, currentState) {
  if (suspended) return '🔴 Suspended';
  switch (currentState) {
    case 'running':  return '🟢 Online';
    case 'starting': return '🟡 Starting';
    case 'stopping': return '🟡 Stopping';
    default:         return '🔴 Offline';
  }
}

function bytesToMB(bytes) {
  return (bytes / 1_048_576).toFixed(1);
}

function bytesToGB(bytes) {
  return (bytes / 1_073_741_824).toFixed(2);
}

function formatUptime(ms) {
  if (!ms) return 'N/A';
  const totalSec = Math.floor(ms / 1000);
  const d = Math.floor(totalSec / 86400);
  const h = Math.floor((totalSec % 86400) / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (d > 0) return `${d}d ${h}h ${m}m`;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  return `${m}m ${s}s`;
}

function ramBar(usedBytes, limitMB) {
  if (!limitMB) return '';
  const usedMB  = usedBytes / 1_048_576;
  const pct     = Math.min(usedMB / limitMB, 1);
  const filled  = Math.round(pct * 10);
  const bar     = '█'.repeat(filled) + '░'.repeat(10 - filled);
  return `[${bar}] ${pct === 0 ? '0' : (pct * 100).toFixed(1)}%`;
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Show live resource stats for your server(s)'),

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
        .setTitle('📊 Server Stats')
        .setColor(0x2b2d31)
        .setTimestamp()
        .setFooter({ text: 'Live data • refreshed on command use' });

      for (const { server, resources } of results) {
        const res   = resources?.resources ?? null;
        const state = resources?.current_state ?? 'offline';
        const statusText = buildStatusText(server.suspended, state);

        let value = `**Status:** ${statusText}\n`;

        if (res && state === 'running') {
          const usedRAM  = bytesToMB(res.memory_bytes);
          const limitRAM = server.limits.memory;
          const usedDisk = bytesToMB(res.disk_bytes);
          const limitDisk = server.limits.disk;
          const rxMB     = bytesToMB(res.network_rx_bytes);
          const txMB     = bytesToMB(res.network_tx_bytes);
          const uptime   = formatUptime(res.uptime);
          const bar      = ramBar(res.memory_bytes, limitRAM);

          value +=
            `**CPU:** ${res.cpu_absolute.toFixed(2)}% / ${server.limits.cpu}%\n` +
            `**RAM:** ${usedRAM} MB / ${limitRAM} MB\n${bar}\n` +
            `**Disk:** ${usedDisk} MB / ${limitDisk} MB\n` +
            `**Network:** ↑ ${txMB} MB  ↓ ${rxMB} MB\n` +
            `**Uptime:** ${uptime}`;
        } else if (server.suspended) {
          value +=
            `**RAM Limit:** ${server.limits.memory} MB\n` +
            `**CPU Limit:** ${server.limits.cpu}%\n` +
            `**Disk Limit:** ${server.limits.disk} MB\n` +
            `*Start the server to see live stats.*`;
        } else {
          value +=
            `**RAM Limit:** ${server.limits.memory} MB\n` +
            `**CPU Limit:** ${server.limits.cpu}%\n` +
            `**Disk Limit:** ${server.limits.disk} MB\n` +
            `*Start the server to see live stats.*`;
        }

        embed.addFields({ name: `🖥️ ${server.name}`, value });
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
