import { EmbedBuilder, PermissionFlagsBits, SlashCommandBuilder } from 'discord.js';

import { getConfig } from '../../config/env.ts';
import { repository } from '../../database/repository.ts';
import { serverService } from '../../services/server-service.ts';
import { logAudit, logError } from '../../utils/logger.ts';
import { deferEphemeral } from '../respond.ts';
import type { SlashCommand } from '../types.ts';

export const suspendCommand: SlashCommand = {
  data: new SlashCommandBuilder()
    .setName('suspend')
    .setDescription('(Admin) Suspend a user server')
    .addUserOption((option) =>
      option
        .setName('user')
        .setDescription('The Discord user whose server to suspend')
        .setRequired(false),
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

    const target = interaction.options.getUser('user') ?? interaction.user;
    if (!repository.getUser(target.id)) {
      await interaction.editReply({ content: `<@${target.id}> has no registered account.` });
      return;
    }

    if (repository.getServers(target.id).length === 0) {
      await interaction.editReply({ content: `<@${target.id}> does not have a server.` });
      return;
    }

    try {
      const result = await serverService.setSuspendedState(target.id, true);
      if (result.changed.length === 0) {
        await interaction.editReply({
          content: `All of <@${target.id}>'s servers are already suspended.`,
        });
        return;
      }

      await logAudit(
        'Server(s) Suspended (Admin)',
        `**Admin:** <@${interaction.user.id}> (\`${interaction.user.username}\`)\n**Target:** <@${target.id}> (\`${target.username}\`)\n**Suspended:** ${result.changed.map((name) => `\`${name}\``).join(', ')}`,
        0xfee75c,
      );

      const embed = new EmbedBuilder()
        .setTitle('Server(s) Suspended')
        .setDescription(
          `Suspended for <@${target.id}>: ${result.changed.map((name) => `**${name}**`).join(', ')}` +
            (result.unchanged.length > 0
              ? `\nAlready suspended: ${result.unchanged.map((name) => `**${name}**`).join(', ')}`
              : ''),
        )
        .setColor(0xfee75c)
        .setTimestamp();

      await interaction.editReply({ embeds: [embed] });
    } catch (error) {
      logError('Suspend command failed', error, {
        command: 'suspend',
        userId: interaction.user.id,
      });
      await interaction.editReply({
        content: 'Failed to suspend the server. Please try again later.',
      });
    }
  },
};
