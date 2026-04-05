import 'dotenv/config';

import { REST, Routes } from 'discord.js';

import { getConfig } from '../config/env.ts';
import { commands } from '../bot/commands/index.ts';

const config = getConfig();

if (!config.discordClientId || !config.discordGuildId) {
  throw new Error('DISCORD_CLIENT_ID and DISCORD_GUILD_ID are required to deploy slash commands.');
}

const rest = new REST({ version: '10' }).setToken(config.discordToken);

await rest.put(Routes.applicationGuildCommands(config.discordClientId, config.discordGuildId), {
  body: commands.map((command) => command.data.toJSON()),
});

console.log(`Deployed ${commands.length} command(s) to guild ${config.discordGuildId}.`);
