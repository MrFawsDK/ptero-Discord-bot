'use strict';

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
} = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('servers')
    .setDescription('List your server and manage its power state'),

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
      const color      = suspended ? 0xed4245 : 0x5865f2;

      const embed = new EmbedBuilder()
        .setTitle('Your Server')
        .addFields(
          { name: 'Name',   value: `\`${server.name}\``,          inline: true  },
          { name: 'Status', value: statusText,                      inline: true  },
          { name: 'RAM',    value: `${server.limits.memory} MB`,   inline: true  },
          { name: 'CPU',    value: `${server.limits.cpu} %`,       inline: true  },
          { name: 'Disk',   value: `${server.limits.disk} MB`,     inline: true  },
          { name: 'UUID',   value: `\`${server.uuid}\``,           inline: false },
        )
        .setColor(color)
        .setTimestamp();

      // Encode uuid into the custom_id so the button handler knows which server to act on.
      // Format: power_<signal>_<uuid>
      const uuid = server.uuid;
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`power_start_${uuid}`)
          .setLabel('▶ Start')
          .setStyle(ButtonStyle.Success)
          .setDisabled(suspended),
        new ButtonBuilder()
          .setCustomId(`power_stop_${uuid}`)
          .setLabel('⏹ Stop')
          .setStyle(ButtonStyle.Danger)
          .setDisabled(suspended),
        new ButtonBuilder()
          .setCustomId(`power_restart_${uuid}`)
          .setLabel('🔄 Restart')
          .setStyle(ButtonStyle.Primary)
          .setDisabled(suspended),
      );

      return interaction.editReply({ embeds: [embed], components: [row] });
    } catch (err) {
      console.error('[/servers]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your server. Please try again later.',
      });
    }
  },
};
