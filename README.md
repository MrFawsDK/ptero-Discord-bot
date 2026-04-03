# ptero Discord bot

A Discord bot that lets users create and manage free Node.js servers on a Pterodactyl panel. Users register an account, deploy a server, and control it (start/stop/restart) directly from Discord.

## Features

- `/register` — creates a Pterodactyl account and sends credentials via DM
- `/create` — deploys a Node.js server on the configured node
- `/servers` — lists your servers with Start / Stop / Restart buttons
- `/status` — shows live server status
- `/suspend` — (admin) suspend a user's servers
- `/unsuspend` — (admin) unsuspend a user's servers
- Full Discord log channel for every action and command

## Requirements

- Node.js 18+
- A Pterodactyl panel with at least one node and free allocations
- A Discord application with a bot token

## Setup

1. **Clone and install**
   ```
   git clone https://github.com/MrFawsDK/ptero-Discord-bot.git
   cd ptero-discord-bot
   npm install
   ```

2. **Configure**
   ```
   cp .env.example .env
   ```
   Fill in `.env`:
   | Variable | Where to find it |
   |---|---|
   | `DISCORD_TOKEN` | Discord Developer Portal → Bot → Token |
   | `DISCORD_CLIENT_ID` | Developer Portal → OAuth2 → Client ID |
   | `DISCORD_GUILD_ID` | Right-click your server in Discord → Copy Server ID |
   | `LOG_CHANNEL_ID` | Right-click the log channel → Copy Channel ID |
   | `ADMIN_ROLE_ID` | Server Settings → Roles → right-click role → Copy Role ID |
   | `PTERODACTYL_URL` | Your panel base URL (no trailing slash) |
   | `PTERODACTYL_API_KEY` | Panel → Admin → Application API → New key (`ptla_…`) |
   | `PTERODACTYL_CLIENT_API_KEY` | Panel → Account → API Credentials → New key (`ptlc_…`) must be an admin account |
   | `PTERO_EGG_ID` | Panel → Admin → Nests → click your egg → ID in URL |
   | `PTERO_NODE_ID` | Panel → Admin → Nodes → click node → ID in URL |
   | `PTERO_DOCKER_IMAGE` | Must match your egg's Docker image |
   | `PTERO_STARTUP` | Startup command for the egg |
   | `PTERO_EGG_ENVIRONMENT` | Compact JSON of egg environment variables |
   | `SERVER_RAM_MB` | RAM limit per user server in MB |

3. **Register slash commands**
   ```
   npm run deploy:commands
   ```

4. **Start**
   ```
   npm start
   ```

## Pterodactyl setup notes

- The Application API key needs full read/write permissions.
- The Client API key must belong to an admin account (used for power actions and resource stats).
- Make sure the node has enough free allocations — one is consumed per `/create`.


## Support

This is not an official Discord bot.

All support and questions are handled through the FawsDevelopment Discord:

https://discord.gg/sWHGnWpa2k