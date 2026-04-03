'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('create')
    .setDescription('Deploy your free Node.js server (one per account)'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const discordId = interaction.user.id;
    const user = db.getUser(discordId);

    if (!user) {
      return interaction.editReply({
        content: 'You need to register first. Use `/register`.',
      });
    }

    if (db.getServers(discordId).length > 0) {
      return interaction.editReply({
        content: 'You already have a server. Use `/servers` to manage it.',
      });
    }

    try {
      // Sanitise the Discord username to a safe server name
      const safeName = interaction.user.username
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .replace(/-{2,}/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 28) || 'myserver';

      const server = await ptero.createServer({
        name:   `${safeName}-bot`,
        userId: user.ptero_user_id,
      });

      db.createServer(discordId, server.id, server.uuid);

      await log(
        'Server Created',
        `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
        `**Server:** \`${server.name}\` (ID \`${server.id}\`)`,
        0x57f287,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server Deployed')
        .setDescription(`Your Node.js server **${server.name}** has been created.`)
        .addFields(
          { name: 'Server ID', value: `\`${server.id}\``,   inline: true },
          { name: 'RAM',       value: `${process.env.SERVER_RAM_MB || 256} MB`, inline: true },
          { name: 'CPU',       value: '25 %',                inline: true },
          { name: 'Disk',      value: '1 GB',                inline: true },
          { name: 'UUID',      value: `\`${server.uuid}\``,  inline: false },
        )
        .setColor(0x57f287)
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/create]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Failed to create your server. Please try again later or contact an administrator.',
      });
    }
  },
};
