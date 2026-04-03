'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags, PermissionFlagsBits } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('suspend')
    .setDescription('(Admin) Suspend a user\'s server')
    .addUserOption(opt =>
      opt
        .setName('user')
        .setDescription('The Discord user whose server to suspend (defaults to yourself)')
        .setRequired(false),
    )
    // Hide command from non-admins in the command picker
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    // Double-check role even if the Discord permission check already gates it
    const adminRoleId = process.env.ADMIN_ROLE_ID;
    if (adminRoleId) {
      const hasRole = interaction.member?.roles?.cache?.has(adminRoleId);
      if (!hasRole) {
        return interaction.editReply({ content: 'You do not have permission to use this command.' });
      }
    }

    const target     = interaction.options.getUser('user') ?? interaction.user;
    const discordId  = target.id;

    if (!db.getUser(discordId)) {
      return interaction.editReply({ content: `<@${discordId}> has no registered account.` });
    }

    const serverRecords = db.getServers(discordId);
    if (!serverRecords.length) {
      return interaction.editReply({ content: `<@${discordId}> does not have a server.` });
    }

    try {
      // Suspend all servers belonging to the target user
      const suspended = [];
      const alreadySuspended = [];

      for (const record of serverRecords) {
        const server = await ptero.getServer(record.ptero_server_id);
        if (server.suspended) {
          alreadySuspended.push(server.name);
          continue;
        }
        await ptero.suspendServer(record.ptero_server_id);
        suspended.push(server.name);
      }

      if (!suspended.length) {
        return interaction.editReply({ content: `All of <@${discordId}>'s servers are already suspended.` });
      }

      await log(
        'Server(s) Suspended (Admin)',
        `**Admin:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n` +
        `**Target:** <@${discordId}> (\`${target.username}\`)\n` +
        `**Suspended:** ${suspended.map(n => `\`${n}\``).join(', ')}`,
        0xfee75c,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server(s) Suspended')
        .setDescription(
          `Suspended for <@${discordId}>: ${suspended.map(n => `**${n}**`).join(', ')}` +
          (alreadySuspended.length ? `\nAlready suspended: ${alreadySuspended.map(n => `**${n}**`).join(', ')}` : ''),
        )
        .setColor(0xfee75c)
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/suspend]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Failed to suspend the server. Please try again later.',
      });
    }
  },
};

