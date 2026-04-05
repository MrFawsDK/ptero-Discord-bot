import { SlashCommandBuilder } from 'discord.js';

import { toInteractionErrorPayload } from '../error-response.ts';
import { deferEphemeral } from '../respond.ts';
import { buildStatusEmbed } from '../views.ts';
import { serverService } from '../../services/server-service.ts';
import { pterodactylClient } from '../../pterodactyl/client.ts';
import { logAudit, logError } from '../../utils/logger.ts';
import type { SlashCommand } from '../types.ts';

export const statusCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('status')
    .setDescription('Show live resource stats for your server(s)'),
  async execute(interaction) {
    await deferEphemeral(interaction);

    try {
      const servers = (await serverService.listServers(interaction.user.id)).filter(
        (server) => server.canManage,
      );
      if (servers.length === 0) {
        await interaction.editReply({
          content: 'You do not have a server yet. Use `/create` to deploy one.',
        });
        return;
      }

      const payload = await Promise.all(
        servers.map(async (item) => ({
          server: await pterodactylClient.getServer(item.server.id),
          resources: await pterodactylClient.getServerResources(item.server.uuid).catch(() => null),
        })),
      );

      await logAudit(
        '🔍 Status Checked',
        `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**Servers:** ${payload.map((item) => `\`${item.server.name}\``).join(', ')}`,
        0x5865f2,
      );
      await interaction.editReply({ embeds: [buildStatusEmbed(payload)] });
    } catch (error) {
      logError('Status command failed', error, { command: 'status', userId: interaction.user.id });
      await interaction.editReply(toInteractionErrorPayload(error));
    }
  },
};
