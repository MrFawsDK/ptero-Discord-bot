import type {
  BaseInteraction,
  InteractionEditReplyOptions,
  InteractionReplyOptions,
} from 'discord.js';
import { MessageFlags } from 'discord.js';

export async function deferEphemeral(interaction: {
  deferReply(options: { flags: number }): Promise<unknown>;
}): Promise<void> {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
}

export async function safeReply(
  interaction: BaseInteraction & {
    deferred: boolean;
    replied: boolean;
    editReply(options: string | InteractionEditReplyOptions): Promise<unknown>;
    reply(options: string | InteractionReplyOptions): Promise<unknown>;
  },
  payload: string | InteractionReplyOptions,
): Promise<unknown> {
  if (interaction.deferred || interaction.replied) {
    if (typeof payload === 'string') {
      return interaction.editReply(payload);
    }

    const { flags: _flags, ...editPayload } = payload;
    return interaction.editReply(editPayload as InteractionEditReplyOptions);
  }

  if (typeof payload === 'string') {
    return interaction.reply({ content: payload, flags: MessageFlags.Ephemeral });
  }

  return interaction.reply({ ...payload, flags: MessageFlags.Ephemeral });
}
