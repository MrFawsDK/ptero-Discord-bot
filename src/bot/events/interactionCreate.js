'use strict';

const { MessageFlags } = require('discord.js');
const db        = require('../../database/db');
const ptero     = require('../../pterodactyl/api');
const { log }   = require('../../utils/logger');
const { checkRateLimit, resetUser } = require('../../utils/rateLimit');

const SIGNAL_LABEL = { start: 'Started', stop: 'Stopped', restart: 'Restarted' };

module.exports = {
  name: 'interactionCreate',

  async execute(interaction) {
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command) return;
      const channelMention = interaction.channel
        ? `<#${interaction.channelId}>`
        : `\`${interaction.channelId}\``;
      await log(
        `📋 Command Used: /${interaction.commandName}`,
        `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n` +
        `**Channel:** ${channelMention}\n` +
        `**Guild:** \`${interaction.guild?.name ?? 'DM'}\``,
        0x5865f2,
      );

      try {
        await command.execute(interaction);
      } catch (err) {
        console.error(`[Command: ${interaction.commandName}]`, err);
        await log(
          `❌ Command Error: /${interaction.commandName}`,
          `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n` +
          `**Error:** \`${err.message?.slice(0, 500) ?? 'Unknown error'}\``,
          0xed4245,
        );

        const payload = {
          content: 'An unexpected error occurred. Please try again later.',
          flags: MessageFlags.Ephemeral,
        };
        if (interaction.deferred || interaction.replied) {
          await interaction.editReply(payload).catch(() => null);
        } else {
          await interaction.reply(payload).catch(() => null);
        }
      }
      return;
    }
    if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

    const discordId = interaction.user.id;
    const customId  = interaction.customId;
    if (interaction.isStringSelectMenu() && customId === 'select_server') {
      const uuid = interaction.values[0];

      await interaction.deferUpdate();
      try {
        const { buildManagePayload } = require('../commands/servers');
        const payload = await buildManagePayload(discordId, uuid);
        if (!payload) return interaction.editReply({ content: 'You do not own this server.', components: [] });
        return interaction.editReply(payload);
      } catch (err) {
        console.error('[Select: select_server]', err.response?.data ?? err.message);
        return interaction.editReply({ content: 'Could not load server controls. Please try again.', components: [] });
      }
    }

    if (!interaction.isButton()) return;
    if (customId.startsWith('manage_')) {
      const uuid = customId.slice('manage_'.length);

      await interaction.deferUpdate();
      try {
        const { buildManagePayload } = require('../commands/servers');
        const payload = await buildManagePayload(discordId, uuid);
        if (!payload) return interaction.editReply({ content: 'You do not own this server.', components: [] });
        return interaction.editReply(payload);
      } catch (err) {
        console.error('[Button: manage]', err.response?.data ?? err.message);
        return interaction.editReply({ content: 'Could not load server controls. Please try again.', components: [] });
      }
    }
    if (customId === 'back_servers') {
      await interaction.deferUpdate();
      try {
        const { buildListPayload } = require('../commands/servers');
        const payload = await buildListPayload(discordId);
        if (!payload) return interaction.editReply({ content: 'You no longer have a server.', components: [] });
        return interaction.editReply(payload);
      } catch (err) {
        console.error('[Button: back_servers]', err.response?.data ?? err.message);
        return interaction.editReply({ content: 'Could not reload server list. Please try again.', components: [] });
      }
    }
    if (customId.startsWith('power_')) {
      const rest   = customId.slice('power_'.length);
      const sep    = rest.indexOf('_');
      const signal = rest.slice(0, sep);
      const uuid   = rest.slice(sep + 1);

      if (!['start', 'stop', 'restart'].includes(signal)) return;

      const userRec = db.getUser(discordId);
      if (!userRec) {
        return interaction.reply({ content: 'You need to register first.', flags: MessageFlags.Ephemeral });
      }
      const ownedServers = await ptero.getUserServers(userRec.ptero_user_id).catch(() => []);
      if (!ownedServers.some(s => s.uuid === uuid)) {
        return interaction.reply({ content: 'You do not own this server.', flags: MessageFlags.Ephemeral });
      }

      await interaction.deferUpdate();
      try {
        if (checkRateLimit(discordId)) {
          await log(
            '⚠️ Rate Limit Hit — Server Auto-Suspended',
            `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
            `**Reason:** Too many power actions in a short time.\n` +
            `**UUID:** \`${uuid}\``,
            0xed4245,
          );
          const servers = db.getServers(discordId);
          for (const s of servers) {
            const srv = await ptero.getServer(s.ptero_server_id).catch(() => null);
            if (srv && !srv.suspended) await ptero.suspendServer(s.ptero_server_id).catch(() => null);
          }
          resetUser(discordId);
          return interaction.editReply({ content: '🚫 You have been rate-limited and your server(s) have been suspended due to spam. Contact an admin.', components: [] });
        }

        await ptero.powerAction(uuid, signal);

        if (signal === 'start' || signal === 'restart') {
          db.touchServer(uuid);
        }

        const label = SIGNAL_LABEL[signal];
        await log(
          `Server ${label}`,
          `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n**UUID:** \`${uuid}\``,
          signal === 'stop' ? 0xed4245 : signal === 'start' ? 0x57f287 : 0x5865f2,
        );

        const { buildManagePayload } = require('../commands/servers');
        const payload = await buildManagePayload(discordId, uuid);
        return interaction.editReply(
          payload ?? { content: `✅ Server **${label}** successfully.`, components: [] },
        );
      } catch (err) {
        console.error(`[Button: power_${signal}]`, err.response?.data ?? err.message);
        await log(
          `❌ Power Action Failed: ${signal}`,
          `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
          `**UUID:** \`${uuid}\`\n` +
          `**Error:** \`${(err.response?.data?.errors?.[0]?.detail ?? err.message)?.slice(0, 300)}\``,
          0xed4245,
        );
        return interaction.editReply({ content: `Failed to ${signal} the server. Please try again later.`, components: [] });
      }
    }
  },
};

