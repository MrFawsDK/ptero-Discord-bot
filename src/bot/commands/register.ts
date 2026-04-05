import { SlashCommandBuilder } from 'discord.js';

import { toInteractionErrorPayload } from '../error-response.ts';
import { deferEphemeral } from '../respond.ts';
import { buildCredentialsEmbed, buildRegistrationEmbed } from '../views.ts';
import { userService } from '../../services/user-service.ts';
import { logError } from '../../utils/logger.ts';
import type { SlashCommand } from '../types.ts';

export const registerCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('register')
    .setDescription('Create your free Pterodactyl account'),
  async execute(interaction) {
    await deferEphemeral(interaction);

    try {
      const result = await userService.registerUser(interaction.user.id, interaction.user.username);

      if (result.plainPassword) {
        await interaction.user
          .send({ embeds: [buildCredentialsEmbed(interaction.user.id, result.plainPassword)] })
          .catch((error) => logError('Failed to send registration DM', error));
      }

      await interaction.editReply({
        embeds: [buildRegistrationEmbed(interaction.user.id, result.plainPassword)],
      });
    } catch (error) {
      logError('Register command failed', error, {
        command: 'register',
        userId: interaction.user.id,
      });
      await interaction.editReply(toInteractionErrorPayload(error));
    }
  },
};
