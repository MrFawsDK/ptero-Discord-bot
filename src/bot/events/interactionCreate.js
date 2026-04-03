'use strict';

const { MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

const SIGNAL_LABEL = { start: 'Started', stop: 'Stopped', restart: 'Restarted' };

module.exports = {
  name: 'interactionCreate',

  async execute(interaction) {
    // ── Slash commands ───────────────────────────────────────────────────────
    if (interaction.isChatInputCommand()) {
      const command = interaction.client.commands.get(interaction.commandName);
      if (!command) return;

      // ── Audit log: every command invocation ──────────────────────────────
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

        // ── Error log ─────────────────────────────────────────────────────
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

    // ── Button interactions ──────────────────────────────────────────────────
    if (!interaction.isButton() && !interaction.isStringSelectMenu()) return;

    const discordId = interaction.user.id;
    const customId  = interaction.customId;

    // ── Select server from menu ──────────────────────────────────────────────
    if (interaction.isStringSelectMenu() && customId === 'select_server') {
      const uuid = interaction.values[0];

      const record = db.getServerByUuid(uuid);
      if (!record || record.discord_id !== discordId) {
        return interaction.reply({ content: 'You do not own this server.', flags: MessageFlags.Ephemeral });
      }

      await interaction.deferUpdate();
      try {
        const { buildManagePayload } = require('../commands/servers');
        const payload = await buildManagePayload(discordId, uuid);
        return interaction.editReply(payload);
      } catch (err) {
        console.error('[Select: select_server]', err.response?.data ?? err.message);
        return interaction.editReply({ content: 'Could not load server controls. Please try again.', components: [] });
      }
    }

    if (!interaction.isButton()) return;

    // ── ⚙ Manage <uuid> ─────────────────────────────────────────────────────
    if (customId.startsWith('manage_')) {
      const uuid   = customId.slice('manage_'.length);
      const record = db.getServerByUuid(uuid);
      if (!record || record.discord_id !== discordId) {
        return interaction.reply({ content: 'You do not own this server.', flags: MessageFlags.Ephemeral });
      }

      await interaction.deferUpdate();
      try {
        const { buildManagePayload } = require('../commands/servers');
        const payload = await buildManagePayload(discordId, uuid);
        return interaction.editReply(payload);
      } catch (err) {
        console.error('[Button: manage]', err.response?.data ?? err.message);
        return interaction.editReply({ content: 'Could not load server controls. Please try again.', components: [] });
      }
    }

    // ── ← Back to list ──────────────────────────────────────────────────────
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

    // ── Power actions ────────────────────────────────────────────────────────
    if (customId.startsWith('power_')) {
      const rest   = customId.slice('power_'.length);
      const sep    = rest.indexOf('_');
      const signal = rest.slice(0, sep);
      const uuid   = rest.slice(sep + 1);

      if (!['start', 'stop', 'restart'].includes(signal)) return;

      const record = db.getServerByUuid(uuid);
      if (!record || record.discord_id !== discordId) {
        return interaction.reply({ content: 'You do not own this server.', flags: MessageFlags.Ephemeral });
      }

      await interaction.deferUpdate();
      try {
        await ptero.powerAction(uuid, signal);

        const label = SIGNAL_LABEL[signal];
        await log(
          `Server ${label}`,
          `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n**UUID:** \`${uuid}\``,
          signal === 'stop' ? 0xed4245 : signal === 'start' ? 0x57f287 : 0x5865f2,
        );

        // Refresh the manage view with updated button states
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

