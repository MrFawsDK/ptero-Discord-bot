'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('unsuspend')
    .setDescription('(Admin) Unsuspend a user\'s server')
    .addUserOption(opt =>
      opt
        .setName('user')
        .setDescription('The Discord user whose server to unsuspend')
        .setRequired(true),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Optional role-based double-check
    const adminRoleId = process.env.ADMIN_ROLE_ID;
    if (adminRoleId) {
      const hasRole = interaction.member?.roles?.cache?.has(adminRoleId);
      if (!hasRole) {
        return interaction.editReply({ content: 'You do not have permission to use this command.' });
      }
    }

    const target    = interaction.options.getUser('user');
    const discordId = target.id;

    if (!db.getUser(discordId)) {
      return interaction.editReply({ content: `<@${discordId}> has no registered account.` });
    }

    const serverRecords = db.getServers(discordId);
    if (!serverRecords.length) {
      return interaction.editReply({ content: `<@${discordId}> does not have any servers.` });
    }

    try {
      const unsuspended    = [];
      const alreadyActive  = [];

      for (const record of serverRecords) {
        const server = await ptero.getServer(record.ptero_server_id);
        if (!server.suspended) {
          alreadyActive.push(server.name);
          continue;
        }
        await ptero.unsuspendServer(record.ptero_server_id);
        unsuspended.push(server.name);
      }

      if (!unsuspended.length) {
        return interaction.editReply({
          content: `All of <@${discordId}>'s servers are already active.`,
        });
      }

      await log(
        'Server(s) Unsuspended (Admin)',
        `**Admin:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n` +
        `**Target:** <@${discordId}> (\`${target.username}\`)\n` +
        `**Unsuspended:** ${unsuspended.map(n => `\`${n}\``).join(', ')}`,
        0x57f287,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server(s) Unsuspended')
        .setDescription(
          `Unsuspended for <@${discordId}>: ${unsuspended.map(n => `**${n}**`).join(', ')}` +
          (alreadyActive.length ? `\nAlready active: ${alreadyActive.map(n => `**${n}**`).join(', ')}` : ''),
        )
        .setColor(0x57f287)
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/unsuspend]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Failed to unsuspend the server. Please try again later.',
      });
    }
  },
};
