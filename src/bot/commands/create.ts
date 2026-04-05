import { SlashCommandBuilder } from 'discord.js';

import { toInteractionErrorPayload } from '../error-response.ts';
import { deferEphemeral } from '../respond.ts';
import { buildServerCreatedEmbed } from '../views.ts';
import { serverService } from '../../services/server-service.ts';
import { logError } from '../../utils/logger.ts';
import type { SlashCommand } from '../types.ts';

export const createCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('create')
    .setDescription('Deploy your free Node.js server (one per account)'),
  async execute(interaction) {
    await deferEphemeral(interaction);

    try {
      const server = await serverService.createServerForUser(
        interaction.user.id,
        interaction.user.username,
      );
      await interaction.editReply({ embeds: [buildServerCreatedEmbed(server)] });
    } catch (error) {
      logError('Create command failed', error, { command: 'create', userId: interaction.user.id });
      await interaction.editReply(toInteractionErrorPayload(error));
    }
  },
};
