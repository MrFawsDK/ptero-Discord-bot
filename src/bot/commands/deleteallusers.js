'use strict';

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
} = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('deleteallusers')
    .setDescription('(Admin) Delete ALL users (and their servers) from Pterodactyl and the database')
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const adminRoleId = process.env.ADMIN_ROLE_ID;
    if (adminRoleId) {
      const hasRole = interaction.member?.roles?.cache?.has(adminRoleId);
      if (!hasRole) {
        return interaction.editReply({ content: 'You do not have permission to use this command.' });
      }
    }

    const totalUsers   = db.countUsers();
    const totalServers = db.countServers();

    if (totalUsers === 0) {
      return interaction.editReply({ content: 'There are no users in the database to delete.' });
    }

    // Confirmation prompt
    const confirmEmbed = new EmbedBuilder()
      .setTitle('⚠️ Confirm: Delete ALL Users')
      .setDescription(
        `This will permanently delete **${totalUsers} user(s)** and **${totalServers} server(s)** from Pterodactyl and the database.\n\n` +
        '**This action cannot be undone.** Are you sure?',
      )
      .setColor(0xff0000)
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('deleteallusers_confirm')
        .setLabel('Yes, delete everything')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('deleteallusers_cancel')
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Secondary),
    );

    await interaction.editReply({ embeds: [confirmEmbed], components: [row] });

    let btnInteraction;
    try {
      btnInteraction = await interaction.channel.awaitMessageComponent({
        filter: i => i.user.id === interaction.user.id &&
                     ['deleteallusers_confirm', 'deleteallusers_cancel'].includes(i.customId),
        time: 60_000,
      });
    } catch {
      await interaction.editReply({ content: 'Timed out — nothing was deleted.', embeds: [], components: [] });
      return;
    }

    await btnInteraction.deferUpdate();

    if (btnInteraction.customId === 'deleteallusers_cancel') {
      await interaction.editReply({ content: 'Cancelled — nothing was deleted.', embeds: [], components: [] });
      return;
    }

    // Delete all servers first
    const allServers = db.getAllServers();
    let serversDeleted = 0;
    const serversFailed = [];

    for (const record of allServers) {
      try {
        await ptero.deleteServer(record.ptero_server_id);
      } catch (err) {
        if (err?.response?.status !== 404) {
          log('warn', `deleteallusers: failed to delete ptero server ${record.ptero_server_id}: ${err.message}`);
          serversFailed.push(record.ptero_server_id);
          continue;
        }
      }
      db.deleteServer(record.ptero_server_id);
      serversDeleted++;
    }

    // Delete all users
    const allUsers = db.getAllUsers();
    let usersDeleted = 0;
    const usersFailed = [];

    for (const record of allUsers) {
      try {
        await ptero.deleteUser(record.ptero_user_id);
      } catch (err) {
        if (err?.response?.status !== 404) {
          log('warn', `deleteallusers: failed to delete ptero user ${record.ptero_user_id}: ${err.message}`);
          usersFailed.push(record.discord_id);
          continue;
        }
      }
      db.deleteUser(record.discord_id);
      usersDeleted++;
    }

    log('info', `deleteallusers: ${interaction.user.tag} deleted ${usersDeleted} users and ${serversDeleted} servers.`);

    const hasFailed = serversFailed.length > 0 || usersFailed.length > 0;

    const resultEmbed = new EmbedBuilder()
      .setTitle('🗑️ All Users Deleted')
      .setColor(hasFailed ? 0xff9900 : 0x57f287)
      .setTimestamp()
      .addFields(
        { name: 'Users deleted',   value: String(usersDeleted),   inline: true },
        { name: 'Servers deleted', value: String(serversDeleted), inline: true },
        { name: 'Failed',          value: String(serversFailed.length + usersFailed.length), inline: true },
      );

    if (hasFailed) {
      const lines = [];
      if (serversFailed.length) lines.push(`**Server IDs that failed:** ${serversFailed.map(id => `\`${id}\``).join(', ')}`);
      if (usersFailed.length)   lines.push(`**Discord IDs that failed:** ${usersFailed.map(id => `<@${id}>`).join(', ')}`);
      resultEmbed.setDescription(lines.join('\n'));
    }

    await interaction.editReply({ embeds: [resultEmbed], components: [] });
  },
};
