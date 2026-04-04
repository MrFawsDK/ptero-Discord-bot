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

module.exports = {
  data: new SlashCommandBuilder()
    .setName('register')
    .setDescription('Create your free Pterodactyl account'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const db = getDb();
    const ptero = getPtero();
    const log = getLog();
    const discordId = interaction.user.id;
    const lockKey = `register:${discordId}`;

    if (db.getUser(discordId)) {
      return interaction.editReply({ content: 'You are already registered. Use `/create` to deploy your server.' });
    }

    if (!db.acquireLock(lockKey)) {
      return interaction.editReply({
        content: 'A registration is already in progress for your account. Please wait a moment and try again.',
      });
    }

    try {
      if (db.getUser(discordId)) {
        return interaction.editReply({ content: 'You are already registered. Use `/create` to deploy your server.' });
      }

      let pteroUser;
      let plainPassword = null;

      try {
        pteroUser = await ptero.getUserByExternalId(discordId);
      } catch (err) {
        if (err.response?.status === 404) {
          const created = await ptero.createUser({
            email:      `${discordId}@discord.local`,
            username:   `discord_${discordId}`,
            firstName:  interaction.user.username.slice(0, 50),
            lastName:   'User',
            externalId: discordId,
          });
          plainPassword = created.password;
          pteroUser     = created;
        } else {
          throw err;
        }
      }

      db.createUser(discordId, pteroUser.id);

      await log(
        'User Registered',
        `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
        `**Pterodactyl ID:** \`${pteroUser.id}\``,
        0x57f287,
      );
      if (plainPassword) {
        const dmEmbed = new EmbedBuilder()
          .setTitle('Your Pterodactyl Credentials')
          .setDescription(
            '**Keep these safe — this message will not be sent again.**\n\n' +
            `Panel: ${process.env.PTERODACTYL_URL}`,
          )
          .addFields(
            { name: 'Username', value: `\`discord_${discordId}\``, inline: false },
            { name: 'Password', value: `\`${plainPassword}\``,      inline: false },
          )
          .setColor(0x5865f2)
          .setTimestamp();

        try {
          await interaction.user.send({ embeds: [dmEmbed] });
        } catch {
        }
      }
      const replyFields = [];
      if (plainPassword) {
        replyFields.push(
          { name: 'Username', value: `\`discord_${discordId}\``, inline: false },
          { name: 'Password', value: `\`${plainPassword}\``,      inline: false },
        );
      }

      const embed = new EmbedBuilder()
        .setTitle('Registration Successful')
        .setDescription(
          plainPassword
            ? 'Your Pterodactyl account is ready. **Your credentials are shown below** ' +
              '(also sent to your DMs).\nUse `/create` to deploy your free Node.js server.'
            : 'Your Pterodactyl account is ready.\nUse `/create` to deploy your free Node.js server.',
        )
        .addFields(...replyFields)
        .setColor(0x57f287)
        .setTimestamp();

      return interaction.editReply({ embeds: [embed] });
    } catch (err) {
      console.error('[/register]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Registration failed. Please try again later or contact an administrator.',
      });
    } finally {
      db.releaseLock(lockKey);
    }
  },
};
