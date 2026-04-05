import { MessageFlags } from 'discord.js';

import { commands } from '../commands/index.ts';
import { buildManageServerReply, buildServerListReply } from '../commands/servers.ts';
import { toInteractionErrorPayload } from '../error-response.ts';
import { safeReply } from '../respond.ts';
import { serverService } from '../../services/server-service.ts';
import { logAudit, logError } from '../../utils/logger.ts';
import type { BotEvent } from '../types.ts';

const commandMap = new Map(commands.map((command) => [command.data.name, command]));

export const interactionCreateEvent: BotEvent<'interactionCreate'> = {
  name: 'interactionCreate',
  async execute(interaction) {
    if (interaction.isChatInputCommand()) {
      const command = commandMap.get(interaction.commandName);
      if (!command) {
        return;
      }

      await logAudit(
        `📋 Command Used: /${interaction.commandName}`,
        `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**Channel:** ${interaction.channel ? `<#${interaction.channelId}>` : `\`${interaction.channelId}\``}\n**Guild:** \`${interaction.guild?.name ?? 'DM'}\``,
        0x5865f2,
      );

      try {
        await command.execute(interaction);
      } catch (error) {
        logError('Command execution failed', error, {
          command: interaction.commandName,
          userId: interaction.user.id,
        });
        await safeReply(interaction, toInteractionErrorPayload(error));
      }

      return;
    }

    if (interaction.isStringSelectMenu() && interaction.customId === 'select_server') {
      await interaction.deferUpdate();
      try {
        await interaction.editReply(
          await buildManageServerReply(interaction.user.id, interaction.values[0]!),
        );
      } catch (error) {
        logError('Server select failed', error, { userId: interaction.user.id });
        await interaction.editReply(toInteractionErrorPayload(error));
      }
      return;
    }

    if (!interaction.isButton()) {
      return;
    }

    if (interaction.customId.startsWith('manage_')) {
      await interaction.deferUpdate();
      try {
        await interaction.editReply(
          await buildManageServerReply(
            interaction.user.id,
            interaction.customId.slice('manage_'.length),
          ),
        );
      } catch (error) {
        logError('Manage button failed', error, { userId: interaction.user.id });
        await interaction.editReply(toInteractionErrorPayload(error));
      }
      return;
    }

    if (interaction.customId === 'back_servers') {
      await interaction.deferUpdate();
      try {
        const payload = await buildServerListReply(interaction.user.id);
        await interaction.editReply(
          payload ?? { content: 'You no longer have a server.', components: [] },
        );
      } catch (error) {
        logError('Back button failed', error, { userId: interaction.user.id });
        await interaction.editReply(toInteractionErrorPayload(error));
      }
      return;
    }

    if (interaction.customId.startsWith('power_')) {
      await interaction.deferUpdate();

      const rest = interaction.customId.slice('power_'.length);
      const [signal, ...uuidParts] = rest.split('_');
      const uuid = uuidParts.join('_');

      if (signal !== 'start' && signal !== 'stop' && signal !== 'restart') {
        return;
      }

      try {
        const result = await serverService.powerAction(
          interaction.user.id,
          interaction.user.username,
          uuid,
          signal,
        );

        if (result.rateLimited) {
          await interaction.editReply({
            content:
              '🚫 You have been rate-limited and your server(s) have been suspended due to spam. Contact an admin.',
            components: [],
          });
          return;
        }

        await interaction.editReply(await buildManageServerReply(interaction.user.id, uuid));
      } catch (error) {
        logError('Power action failed', error, { userId: interaction.user.id, uuid, signal });
        await logAudit(
          `❌ Power Action Failed: ${signal}`,
          `**User:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**UUID:** \`${uuid}\`\n**Error:** \`${error instanceof Error ? error.message.slice(0, 300) : 'Unknown error'}\``,
          0xed4245,
        );
        await interaction.editReply(toInteractionErrorPayload(error));
      }
    }
  },
};
