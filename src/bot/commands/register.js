'use strict';

const { SlashCommandBuilder, EmbedBuilder, MessageFlags } = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

module.exports = {
  data: new SlashCommandBuilder()
    .setName('register')
    .setDescription('Create your free Pterodactyl account'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const discordId = interaction.user.id;

    if (db.getUser(discordId)) {
      return interaction.editReply({ content: 'You are already registered. Use `/create` to deploy your server.' });
    }

    try {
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
    }
  },
};
