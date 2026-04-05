import { Client, Collection, GatewayIntentBits } from 'discord.js';

import { getConfig } from '../config/env.ts';
import { logError } from '../utils/logger.ts';
import { commands } from './commands/index.ts';
import { events } from './events/index.ts';
import { setBotClient } from './runtime.ts';
import type { SlashCommand } from './types.ts';

export const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

export const commandCollection = new Collection<string, SlashCommand>();
for (const command of commands) {
  commandCollection.set(command.data.name, command);
}

setBotClient(client);

for (const event of events) {
  if (event.once) {
    client.once(event.name, (...args: any[]) => event.execute(...args));
  } else {
    client.on(event.name, (...args: any[]) => event.execute(...args));
  }
}

export async function startBot(): Promise<void> {
  try {
    await client.login(getConfig().discordToken);
  } catch (error) {
    logError('Discord login failed', error);
    throw error;
  }
}
