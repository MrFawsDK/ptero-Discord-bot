# ptero Discord bot

A Discord bot that lets users create and manage free Node.js servers on a Pterodactyl panel. Users can register an account, deploy a server, check status, and control power actions directly from Discord.

## Features

- `/register` creates a Pterodactyl account and sends credentials by DM
- `/create` deploys one Node.js server for the user
- `/servers` lists owned servers and shows Start / Stop / Restart controls
- `/status` shows live server status and resource usage
- `/suspend` lets admins suspend a user's server
- `/unsuspend` lets admins unsuspend a user's server
- audit logging to a Discord log channel
- inactivity suspension and simple anti-spam protection

## Tech stack

- Bun for package management, scripts, and tests
- TypeScript only
- Discord.js
- Better SQLite3
- Express health endpoint

## Requirements

- Node.js 18+ available on the machine
- A Discord application with a bot token
- A Pterodactyl panel with:
  - at least one node
  - at least one free allocation
  - one Node.js-compatible egg
  - an Application API key
  - a Client API key from an admin panel account

## Quick start

1. Clone and install:

```bash
git clone https://github.com/MrFawsDK/ptero-Discord-bot.git
cd ptero-Discord-bot
bun install
```

2. Create your env file:

```bash
cp .env.example .env
```

3. Fill in `.env`

4. Register slash commands:

```bash
bun run deploy:commands
```

5. Start the bot:

```bash
bun run dev
```

For production:

```bash
bun run start
```

## Scripts

```bash
bun run dev
bun run start
bun run deploy:commands
bun run typecheck
bun run test
bun run check
bun run format
bun run format:check
```

## Environment variables

| Variable                       | Description                                  | Where to find it                                         |
| ------------------------------ | -------------------------------------------- | -------------------------------------------------------- |
| `DISCORD_TOKEN`                | Bot token                                    | Discord Developer Portal -> Bot -> Token                 |
| `DISCORD_CLIENT_ID`            | Application client ID                        | Discord Developer Portal -> OAuth2 / General Information |
| `DISCORD_GUILD_ID`             | Guild/server ID for slash command deployment | Right-click Discord server -> Copy Server ID             |
| `LOG_CHANNEL_ID`               | Channel used for audit logs                  | Right-click channel -> Copy Channel ID                   |
| `ADMIN_ROLE_ID`                | Optional role allowed to use admin commands  | Server Settings -> Roles                                 |
| `PTERODACTYL_URL`              | Panel base URL, without trailing slash       | Your panel URL                                           |
| `PTERODACTYL_API_KEY`          | Application API key                          | Pterodactyl -> Admin -> Application API                  |
| `PTERODACTYL_CLIENT_API_KEY`   | Client API key from an admin account         | Pterodactyl -> Account -> API Credentials                |
| `PTERO_EGG_ID`                 | Egg ID used for server creation              | Pterodactyl -> Admin -> Nests -> Egg                     |
| `PTERO_NODE_ID`                | Node ID used for allocation lookup           | Pterodactyl -> Admin -> Nodes                            |
| `PTERO_DOCKER_IMAGE`           | Docker image for the egg                     | Egg startup / egg settings                               |
| `PTERO_STARTUP`                | Startup command for the egg                  | Egg startup config                                       |
| `PTERO_EGG_ENVIRONMENT`        | JSON object with egg environment variables   | Based on your egg requirements                           |
| `SERVER_RAM_MB`                | Memory limit per user server                 | Your own policy                                          |
| `SERVER_DISK_MB`               | Disk limit per user server                   | Your own policy                                          |
| `SERVER_CPU_PERCENT`           | CPU limit per user server                    | Your own policy                                          |
| `SERVER_IO_WEIGHT`             | Pterodactyl IO weight                        | Your own policy                                          |
| `SERVER_BACKUP_LIMIT`          | Backup feature limit                         | Your own policy                                          |
| `SERVER_ALLOCATION_LIMIT`      | Allocation feature limit                     | Usually `1`                                              |
| `POWER_ACTION_WINDOW_MS`       | Anti-spam rate limit window                  | Optional, default in `.env.example`                      |
| `POWER_ACTION_MAX_HITS`        | Max power actions allowed in the window      | Optional, default in `.env.example`                      |
| `INACTIVITY_DAYS`              | Days before inactive servers are suspended   | Optional, default in `.env.example`                      |
| `INACTIVITY_CHECK_INTERVAL_MS` | How often inactivity checks run              | Optional, default in `.env.example`                      |

## Pterodactyl setup guide

### 1. Create or choose a Node.js egg

You need an egg that can run a normal Node.js app.

Check these values from the egg:

- Egg ID
- Docker image
- Startup command
- Required environment variables

If your egg requires environment values, convert them into JSON for `PTERO_EGG_ENVIRONMENT`.

Example:

```json
{ "JS_FILE": "index.js" }
```

If your egg expects more fields, include them all in the JSON.

### 2. Prepare a node

Choose the node where free servers should be created.

You need:

- the Node ID
- at least one free allocation/port
- enough RAM / disk / CPU available for your configured limits

This bot looks for a free allocation on the configured node when `/create` is used.

### 3. Create an Application API key

Go to:

- Pterodactyl Admin
- Application API
- create a new key

This key is used for:

- creating users
- creating servers
- reading server data
- suspending and unsuspending servers

Use that key as `PTERODACTYL_API_KEY`.

### 4. Create a Client API key on an admin account

Go to the account that will control live server power actions and stats.

Then:

- Account
- API Credentials
- create a new Client API key

That account must be able to access the created servers. In this setup, using an admin panel account is the simplest option.

Use that key as `PTERODACTYL_CLIENT_API_KEY`.

### 5. Set your resource policy

Define the free-server limits in `.env`:

```env
SERVER_RAM_MB=256
SERVER_DISK_MB=1024
SERVER_CPU_PERCENT=25
SERVER_IO_WEIGHT=500
SERVER_BACKUP_LIMIT=1
SERVER_ALLOCATION_LIMIT=1
```

Keep these realistic for the node capacity.

### 6. Verify the startup values

Before launching the bot, confirm:

- `PTERO_EGG_ID` points to the correct egg
- `PTERO_NODE_ID` points to the correct node
- `PTERO_DOCKER_IMAGE` matches the egg image
- `PTERO_STARTUP` matches the egg startup command
- `PTERO_EGG_ENVIRONMENT` contains all required variables

If one of these is wrong, server creation will fail.

## Recommended first test

After setup:

1. Run `bun run deploy:commands`
2. Start the bot with `bun run dev`
3. Use `/register`
4. Use `/create`
5. Use `/servers`
6. Test Start / Stop / Restart
7. Use `/status`

If `/create` fails, the first things to check are:

- no free allocations on the configured node
- wrong egg ID
- wrong startup command
- missing egg environment variables
- API key permissions

## Project structure

```text
src/
  bot/          Discord client, commands, events, replies, views
  config/       Environment parsing and runtime config
  database/     SQLite repository
  domain/       Shared types and app errors
  http/         Health server
  pterodactyl/  Panel client
  scripts/      One-off scripts such as slash command deployment
  services/     Business logic
  utils/        Logging and background jobs
test/           Bun test suite
```

## Team consistency

The repo includes:

- strict TypeScript config
- Prettier config
- VS Code workspace settings
- `.editorconfig`

Recommended workflow:

```bash
bun run format
bun run check
```

## Support

This is not an official Discord bot.

Support and questions are handled through the FawsDevelopment Discord:

https://discord.gg/sWHGnWpa2k
