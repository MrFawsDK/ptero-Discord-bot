'use strict';

require('dotenv').config();

const { REST, Routes } = require('discord.js');
const fs   = require('fs');
const path = require('path');

const commandsPath = path.join(__dirname, 'src', 'bot', 'commands');

const commands = fs
  .readdirSync(commandsPath)
  .filter(f => f.endsWith('.js'))
  .map(f => {
    const cmd = require(path.join(commandsPath, f));
    if (!cmd.data) {
      console.warn(`[deploy] Skipping ${f} — no .data export.`);
      return null;
    }
    return cmd.data.toJSON();
  })
  .filter(Boolean);

const rest = new REST().setToken(process.env.DISCORD_TOKEN);

(async () => {
  try {
    console.log(`Deploying ${commands.length} slash command(s) to guild ${process.env.DISCORD_GUILD_ID}...`);

    await rest.put(
      Routes.applicationGuildCommands(
        process.env.DISCORD_CLIENT_ID,
        process.env.DISCORD_GUILD_ID,
      ),
      { body: commands },
    );

    console.log('All slash commands deployed successfully.');
  } catch (err) {
    console.error('[deploy] Failed to deploy commands:', err.message);
    process.exit(1);
  }
})();
