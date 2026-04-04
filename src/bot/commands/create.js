'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');

function getDb() {
  return require('../../database/db');
}

function getPtero() {
  return require('../../pterodactyl/api');
}

function getLog() {
  return require('../../utils/logger').log;
}

async function deployServerForUser({ discordId, username, user, dbModule = getDb(), pteroModule = getPtero(), logFn = getLog() }) {
  const lockKey = `create:${discordId}`;

  if (!dbModule.acquireLock(lockKey)) {
    const err = new Error('A server deployment is already in progress for this account.');
    err.code = 'LOCKED';
    throw err;
  }

  try {
    if (dbModule.getServers(discordId).length > 0) {
      const err = new Error('You already have a server.');
      err.code = 'SERVER_EXISTS';
      throw err;
    }

    const safeName = username
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '-')
      .replace(/-{2,}/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 28) || 'myserver';

    const server = await pteroModule.createServer({
      name:   `${safeName}-bot`,
      userId: user.ptero_user_id,
    });

    try {
      dbModule.createServer(discordId, server.id, server.uuid);
    } catch (dbErr) {
      try {
        await pteroModule.deleteServer(server.id);
      } catch (cleanupErr) {
        console.error(
          `[Create Cleanup] Failed to delete orphaned server ${server.id}:`,
          cleanupErr.response?.data ?? cleanupErr.message,
        );
      }
      throw dbErr;
    }

    await logFn(
      'Server Created',
      `**User:** <@${discordId}> (\`${username}\`)\n` +
      `**Server:** \`${server.name}\` (ID \`${server.id}\`)`,
      0x57f287,
    );

    return server;
  } finally {
    dbModule.releaseLock(lockKey);
  }
}

module.exports = {
  data: new SlashCommandBuilder()
    .setName('create')
    .setDescription('Deploy your free Node.js server (one per account)'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const db = getDb();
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
      const server = await deployServerForUser({
        discordId,
        username: interaction.user.username,
        user,
      });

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
      if (err.code === 'LOCKED') {
        return interaction.editReply({
          content: 'A server deployment is already in progress for your account. Please wait for it to finish.',
        });
      }
      if (err.code === 'SERVER_EXISTS') {
        return interaction.editReply({
          content: 'You already have a server. Use `/servers` to manage it.',
        });
      }
      console.error('[/create]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Failed to create your server. Please try again later or contact an administrator.',
      });
    }
  },
};

module.exports.deployServerForUser = deployServerForUser;
