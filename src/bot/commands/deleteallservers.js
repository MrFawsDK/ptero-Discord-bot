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
    .setName('deleteallservers')
    .setDescription('(Admin) Delete ALL servers for every user — this cannot be undone')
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

    const totalServers = db.countServers();
    if (totalServers === 0) {
      return interaction.editReply({ content: 'There are no servers in the database to delete.' });
    }

    // Ask for confirmation before doing anything destructive
    const confirmEmbed = new EmbedBuilder()
      .setTitle('⚠️ Confirm: Delete ALL Servers')
      .setDescription(
        `This will permanently delete **${totalServers} server(s)** across all users from Pterodactyl and the database.\n\n` +
        '**This action cannot be undone.** Are you sure?',
      )
      .setColor(0xff0000)
      .setTimestamp();

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('deleteallservers_confirm')
        .setLabel('Yes, delete everything')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId('deleteallservers_cancel')
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Secondary),
    );

    await interaction.editReply({ embeds: [confirmEmbed], components: [row] });

    // Wait for button press (60 second window)
    let btnInteraction;
    try {
      btnInteraction = await interaction.channel.awaitMessageComponent({
        filter: i => i.user.id === interaction.user.id &&
                     ['deleteallservers_confirm', 'deleteallservers_cancel'].includes(i.customId),
        time: 60_000,
      });
    } catch {
      await interaction.editReply({ content: 'Timed out — no servers were deleted.', embeds: [], components: [] });
      return;
    }

    await btnInteraction.deferUpdate();

    if (btnInteraction.customId === 'deleteallservers_cancel') {
      await interaction.editReply({ content: 'Cancelled — no servers were deleted.', embeds: [], components: [] });
      return;
    }

    // Confirmed — proceed with deletion
    const allRecords = db.getAllServers();
    let deleted = 0;
    const failed = [];

    for (const record of allRecords) {
      try {
        await ptero.deleteServer(record.ptero_server_id);
      } catch (err) {
        // 404 means it's already gone on the panel side — still remove from DB
        if (err?.response?.status !== 404) {
          log('warn', `deleteallservers: failed to delete ptero server ${record.ptero_server_id}: ${err.message}`);
          failed.push(record.ptero_server_id);
          continue;
        }
      }
      db.deleteServer(record.ptero_server_id);
      deleted++;
    }

    log('info', `deleteallservers: ${interaction.user.tag} deleted ${deleted} server(s). Failed: ${failed.length}`);

    const resultEmbed = new EmbedBuilder()
      .setTitle('🗑️ All Servers Deleted')
      .setColor(failed.length ? 0xff9900 : 0x57f287)
      .setTimestamp()
      .addFields(
        { name: 'Deleted', value: String(deleted), inline: true },
        { name: 'Failed',  value: String(failed.length), inline: true },
      );

    if (failed.length) {
      resultEmbed.setDescription(
        `The following Pterodactyl server IDs could not be deleted and remain in an unknown state:\n` +
        failed.map(id => `\`${id}\``).join(', '),
      );
    }

    await interaction.editReply({ embeds: [resultEmbed], components: [] });
  },
};
