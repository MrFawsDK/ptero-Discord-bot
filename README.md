# ptero-discord-bot

Discord bot for managing free Node.js servers on a Pterodactyl panel.

## Stack

- Bun for package management, scripts, and tests
- TypeScript only, no JavaScript source
- Discord.js for slash commands and interactions
- Better SQLite3 for local persistence
- Express health endpoint for runtime checks

## Scripts

```bash
bun run dev
bun run start
bun run deploy:commands
bun run typecheck
bun run test
bun run check
bun run format
```

## Setup

1. Install dependencies:

```bash
bun install
```

2. Copy environment variables:

```bash
cp .env.example .env
```

3. Fill in the Discord and Pterodactyl values in `.env`.

4. Register slash commands:

```bash
bun run deploy:commands
```

5. Start the bot:

```bash
bun run dev
```

## Project structure

```text
src/
  bot/          Discord client, commands, events, views
  config/       Environment parsing and runtime config
  database/     SQLite repository
  domain/       Shared types and app errors
  http/         Health server
  pterodactyl/  Panel client
  scripts/      One-off scripts such as slash command deployment
  services/     Bot business logic
  utils/        Logging and background jobs
test/           Bun test suite
```

## Team consistency

The repo includes:

- Prettier config
- VS Code workspace recommendations/settings
- `.editorconfig`
- strict TypeScript config

Run `bun run format` before committing if you have touched multiple files.
