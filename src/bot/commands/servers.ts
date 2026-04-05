import { SlashCommandBuilder } from 'discord.js';

import { toInteractionErrorPayload } from '../error-response.ts';
import { deferEphemeral } from '../respond.ts';
import { buildManageServerPayload, buildServerListPayload } from '../views.ts';
import { serverService } from '../../services/server-service.ts';
import { logAudit, logError } from '../../utils/logger.ts';
import type { SlashCommand } from '../types.ts';

export async function buildServerListReply(discordId: string) {
  const servers = await serverService.listServers(discordId);
  if (servers.length === 0) {
    return null;
  }

  return buildServerListPayload(servers);
}

export async function buildManageServerReply(discordId: string, uuid: string) {
  const server = await serverService.getManagedServer(discordId, uuid);
  return buildManageServerPayload(server);
}

export const serversCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('servers')
    .setDescription('List your servers and manage their power state'),
  async execute(interaction) {
    await deferEphemeral(interaction);

    try {
      const payload = await buildServerListReply(interaction.user.id);
      if (!payload) {
        await interaction.editReply({
          content: 'You do not have any servers yet. Use `/create` to deploy one.',
        });
        return;
      }

      await logAudit(
        '📋 Servers Viewed',
        `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**Servers:** \`${payload.embeds[0]?.data.fields?.length ?? 0}\` server(s) listed.`,
        0x5865f2,
      );
      await interaction.editReply(payload);
    } catch (error) {
      logError('Servers command failed', error, {
        command: 'servers',
        userId: interaction.user.id,
      });
      await interaction.editReply(toInteractionErrorPayload(error));
    }
  },
};
