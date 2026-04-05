import { EmbedBuilder } from 'discord.js';

import { getConfig } from '../config/env.ts';
import { getBotClient } from '../bot/runtime.ts';

export function logInfo(message: string, context?: Record<string, unknown>): void {
  console.log(`[info] ${message}`, context ?? {});
}

export function logWarn(message: string, context?: Record<string, unknown>): void {
  console.warn(`[warn] ${message}`, context ?? {});
}

export function logError(message: string, error: unknown, context?: Record<string, unknown>): void {
  console.error(`[error] ${message}`, context ?? {}, error);
}

export async function logAudit(
  title: string,
  description: string,
  color = 0x5865f2,
): Promise<void> {
  try {
    const client = getBotClient();
    if (!client?.isReady()) {
      return;
    }

    const channel = await client.channels.fetch(getConfig().logChannelId).catch(() => null);
    if (!channel?.isTextBased() || !('send' in channel)) {
      return;
    }

    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (error) {
    logError('Failed to send audit log', error);
  }
}
