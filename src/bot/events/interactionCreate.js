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

      try {
        await command.execute(interaction);
      } catch (err) {
        console.error(`[Command: ${interaction.commandName}]`, err);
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
    if (interaction.isButton()) {
      const [prefix, signal, ...uuidParts] = interaction.customId.split('_');

      if (prefix !== 'power') return; // not ours

      const uuid       = uuidParts.join('_');
      const discordId  = interaction.user.id;

      // Verify the server belongs to the user pressing the button
      const serverRecord = db.getServer(discordId);
      if (!serverRecord || serverRecord.ptero_server_uuid !== uuid) {
        return interaction.reply({
          content: 'You do not own this server.',
          flags: MessageFlags.Ephemeral,
        });
      }

      if (!['start', 'stop', 'restart'].includes(signal)) return;

      await interaction.deferReply({ flags: MessageFlags.Ephemeral });

      try {
        await ptero.powerAction(uuid, signal);

        const label = SIGNAL_LABEL[signal];

        await log(
          `Server ${label}`,
          `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
          `**UUID:** \`${uuid}\``,
          signal === 'stop' ? 0xed4245 : signal === 'start' ? 0x57f287 : 0x5865f2,
        );

        return interaction.editReply({ content: `✅ Server **${label}** successfully.` });
      } catch (err) {
        console.error(`[Button: power_${signal}]`, err.response?.data ?? err.message);
        return interaction.editReply({
          content: `Failed to ${signal} the server. Please try again later.`,
        });
      }
    }
  },
};

