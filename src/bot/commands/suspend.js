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

    const serverRecord = db.getServer(discordId);
    if (!serverRecord) {
      return interaction.editReply({ content: `<@${discordId}> does not have a server.` });
    }

    try {
      const server = await ptero.getServer(serverRecord.ptero_server_id);

      if (server.suspended) {
        return interaction.editReply({ content: `<@${discordId}>'s server is already suspended.` });
      }

      await ptero.suspendServer(serverRecord.ptero_server_id);

      await log(
        'Server Suspended (Admin)',
        `**Admin:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n` +
        `**Target:** <@${discordId}> (\`${target.username}\`)\n` +
        `**Server:** \`${server.name}\` (ID \`${serverRecord.ptero_server_id}\`)`,
        0xfee75c,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server Suspended')
        .setDescription(`**${server.name}** (owned by <@${discordId}>) has been suspended.`)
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

