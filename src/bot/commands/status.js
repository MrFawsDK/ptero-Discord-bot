'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');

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
        serverRecords.map(r => ptero.getServer(r.ptero_server_id)),
      );

      const embed = new EmbedBuilder()
        .setTitle('Server Status')
        .setColor(0x5865f2)
        .setTimestamp();

      for (const server of results) {
        const suspended  = server.suspended;
        const statusText = suspended ? '🔴 Suspended' : '🟢 Active';
        embed.addFields({
          name:  server.name,
          value: `Status: ${statusText}  •  RAM: ${server.limits.memory} MB  •  CPU: ${server.limits.cpu}%  •  Disk: ${server.limits.disk} MB\nUUID: \`${server.uuid}\``,
        });
      }

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/status]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your server status. Please try again later.',
      });
    }
  },
};
