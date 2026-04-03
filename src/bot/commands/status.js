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

    const serverRecord = db.getServer(discordId);
    if (!serverRecord) {
      return interaction.editReply({
        content: 'You do not have a server yet. Use `/create` to deploy one.',
      });
    }

    try {
      const server = await ptero.getServer(serverRecord.ptero_server_id);

      const suspended  = server.suspended;
      const statusText = suspended ? '🔴 Suspended' : '🟢 Active';
      const color      = suspended ? 0xed4245 : 0x57f287;

      const embed = new EmbedBuilder()
        .setTitle('Server Status')
        .addFields(
          { name: 'Name',   value: `\`${server.name}\``,           inline: true  },
          { name: 'Status', value: statusText,                       inline: true  },
          { name: 'RAM',    value: `${server.limits.memory} MB`,    inline: true  },
          { name: 'CPU',    value: `${server.limits.cpu} %`,        inline: true  },
          { name: 'Disk',   value: `${server.limits.disk} MB`,      inline: true  },
          { name: 'UUID',   value: `\`${server.uuid}\``,            inline: false },
        )
        .setColor(color)
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/status]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your server status. Please try again later.',
      });
    }
  },
};
