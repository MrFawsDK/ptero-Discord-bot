import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { getConfig } from '../../config/env.ts';
import { repository } from '../../database/repository.ts';
import { serverService } from '../../services/server-service.ts';
import { logAudit, logError } from '../../utils/logger.ts';
import { deferEphemeral } from '../respond.ts';
import type { SlashCommand } from '../types.ts';

export const unsuspendCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('unsuspend')
    .setDescription('(Admin) Unsuspend a user server')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The Discord user whose server to unsuspend')
        .setRequired(true),
    )
    .setDefaultMemberPermissions(PermissionFlagsBits.Administrator),
  async execute(interaction) {
    await deferEphemeral(interaction);

    const adminRoleId = getConfig().adminRoleId;
    const roles =
      interaction.member && 'roles' in interaction.member ? interaction.member.roles : null;
    const hasAdminRole =
      !adminRoleId || (!!roles && !Array.isArray(roles) && roles.cache.has(adminRoleId));

    if (!hasAdminRole) {
      await interaction.editReply({ content: 'You do not have permission to use this command.' });
      return;
    }

    const target = interaction.options.getUser('user', true);
    if (!repository.getUser(target.id)) {
      await interaction.editReply({ content: `<@${target.id}> has no registered account.` });
      return;
    }

    if (repository.getServers(target.id).length === 0) {
      await interaction.editReply({ content: `<@${target.id}> does not have any servers.` });
      return;
    }

    try {
      const result = await serverService.setSuspendedState(target.id, false);
      if (result.changed.length === 0) {
        await interaction.editReply({
          content: `All of <@${target.id}>'s servers are already active.`,
        });
        return;
      }

      await logAudit(
        'Server(s) Unsuspended (Admin)',
        `**Admin:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**Target:** <@${target.id}> (\`${target.username}\`)\n**Unsuspended:** ${result.changed.map((name) => `\`${name}\``).join(', ')}`,
        0x57f287,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server(s) Unsuspended')
        .setDescription(
          `Unsuspended for <@${target.id}>: ${result.changed.map((name) => `**${name}**`).join(', ')}` +
            (result.unchanged.length > 0
              ? `\nAlready active: ${result.unchanged.map((name) => `**${name}**`).join(', ')}`
              : ''),
        )
        .setColor(0x57f287)
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      logError('Unsuspend command failed', error, {
        command: 'unsuspend',
        userId: interaction.user.id,
      });
      await interaction.editReply({
        content: 'Failed to unsuspend the server. Please try again later.',
      });
    }
  },
};
