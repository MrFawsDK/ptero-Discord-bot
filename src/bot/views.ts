import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
} from 'discord.js';

import { getConfig } from '../config/env.ts';
import type { ManagedServerSummary, PteroServer, PteroServerResources } from '../domain/types.ts';

export function buildStatusText(suspended: boolean, state?: string): string {
  if (suspended) {
    return '🔴 Suspended';
  }

  switch (state) {
    case 'running':
      return '🟢 Online';
    case 'starting':
      return '🟡 Starting';
    case 'stopping':
      return '🟡 Stopping';
    default:
      return '🔴 Offline';
  }
}

export function buildRegistrationEmbed(discordId: string, plainPassword: string | null) {
  const embed = new EmbedBuilder()
    .setTitle('Registration Successful')
    .setDescription(
      plainPassword
        ? 'Your Pterodactyl account is ready. Your credentials are shown below and were also sent by DM.'
        : 'Your Pterodactyl account is ready. Use `/create` to deploy your free Node.js server.',
    )
    .setColor(0x57f287)
    .setTimestamp();

  if (plainPassword) {
    embed.addFields(
      { name: 'Username', value: `\`discord_${discordId}\``, inline: false },
      { name: 'Password', value: `\`${plainPassword}\``, inline: false },
    );
  }

  return embed;
}

export function buildCredentialsEmbed(discordId: string, plainPassword: string) {
  return new EmbedBuilder()
    .setTitle('Your Pterodactyl Credentials')
    .setDescription(`Panel: ${getConfig().pterodactylUrl}`)
    .addFields(
      { name: 'Username', value: `\`discord_${discordId}\``, inline: false },
      { name: 'Password', value: `\`${plainPassword}\``, inline: false },
    )
    .setColor(0x5865f2)
    .setTimestamp();
}

export function buildServerCreatedEmbed(server: PteroServer) {
  const config = getConfig();

  return new EmbedBuilder()
    .setTitle('Server Deployed')
    .setDescription(`Your Node.js server **${server.name}** has been created.`)
    .addFields(
      { name: 'Server ID', value: `\`${server.id}\``, inline: true },
      { name: 'RAM', value: `${config.serverResources.memoryMb} MB`, inline: true },
      { name: 'CPU', value: `${config.serverResources.cpuPercent}%`, inline: true },
      { name: 'Disk', value: `${config.serverResources.diskMb} MB`, inline: true },
      { name: 'UUID', value: `\`${server.uuid}\``, inline: false },
    )
    .setColor(0x57f287)
    .setTimestamp();
}

export function buildServerListPayload(servers: ManagedServerSummary[]) {
  const embed = new EmbedBuilder()
    .setTitle('🖥️ Your Servers')
    .setDescription(
      servers.length === 1
        ? 'Click **⚙ Manage** to control your server.'
        : 'Pick a server from the menu below, then click **⚙ Manage** to control it.',
    )
    .setColor(0x5865f2)
    .setTimestamp();

  for (const item of servers) {
    const manageNote = item.canManage ? '' : '  •  *view only*';
    embed.addFields({
      name: item.server.name,
      value:
        `**Status:** ${buildStatusText(item.server.suspended, item.resources?.current_state)}${manageNote}\n` +
        `**RAM:** ${item.server.limits.memory} MB  •  **CPU:** ${item.server.limits.cpu}%  •  **Disk:** ${item.server.limits.disk} MB\n` +
        `**UUID:** \`${item.server.uuid}\``,
    });
  }

  const components: Array<ActionRowBuilder<ButtonBuilder | StringSelectMenuBuilder>> = [];
  const manageable = servers.filter((server) => server.canManage);

  if (manageable.length === 1 && servers.length === 1) {
    components.push(
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`manage_${manageable[0]!.server.uuid}`)
          .setLabel('⚙ Manage')
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  } else if (manageable.length > 0) {
    components.push(
      new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
        new StringSelectMenuBuilder()
          .setCustomId('select_server')
          .setPlaceholder('Choose a server to manage…')
          .addOptions(
            manageable
              .slice(0, 25)
              .map((item) =>
                new StringSelectMenuOptionBuilder()
                  .setLabel(item.server.name)
                  .setValue(item.server.uuid)
                  .setDescription(
                    buildStatusText(item.server.suspended, item.resources?.current_state),
                  ),
              ),
          ),
      ),
    );
  }

  return { embeds: [embed], components };
}

export function buildManageServerPayload(item: ManagedServerSummary) {
  const state = item.resources?.current_state ?? 'offline';
  const isRunning = !item.server.suspended && (state === 'running' || state === 'starting');
  const isStopped = item.server.suspended || state === 'offline' || state === 'stopped';

  const embed = new EmbedBuilder()
    .setTitle(`Managing: ${item.server.name}`)
    .addFields(
      { name: 'Status', value: buildStatusText(item.server.suspended, state), inline: true },
      { name: 'RAM', value: `${item.server.limits.memory} MB`, inline: true },
      { name: 'CPU', value: `${item.server.limits.cpu}%`, inline: true },
      { name: 'Disk', value: `${item.server.limits.disk} MB`, inline: true },
      { name: 'UUID', value: `\`${item.server.uuid}\``, inline: false },
    )
    .setColor(item.server.suspended ? 0xed4245 : isRunning ? 0x57f287 : 0x5865f2)
    .setTimestamp();

  const components = [
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`power_start_${item.server.uuid}`)
        .setLabel('▶ Start')
        .setStyle(ButtonStyle.Success)
        .setDisabled(isRunning || item.server.suspended),
      new ButtonBuilder()
        .setCustomId(`power_stop_${item.server.uuid}`)
        .setLabel('⏹ Stop')
        .setStyle(ButtonStyle.Danger)
        .setDisabled(isStopped),
      new ButtonBuilder()
        .setCustomId(`power_restart_${item.server.uuid}`)
        .setLabel('🔄 Restart')
        .setStyle(ButtonStyle.Primary)
        .setDisabled(isStopped),
      new ButtonBuilder()
        .setCustomId('back_servers')
        .setLabel('← Back')
        .setStyle(ButtonStyle.Secondary),
    ),
  ];

  return { embeds: [embed], components };
}

function bytesToMB(bytes: number): string {
  return (bytes / 1_048_576).toFixed(1);
}

function formatUptime(ms?: number): string {
  if (!ms) {
    return 'N/A';
  }

  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

function ramBar(usedBytes: number, limitMb: number): string {
  const usedMb = usedBytes / 1_048_576;
  const percentage = Math.min(usedMb / limitMb, 1);
  const filled = Math.round(percentage * 10);
  return `[${'█'.repeat(filled)}${'░'.repeat(10 - filled)}] ${percentage === 0 ? '0' : (percentage * 100).toFixed(1)}%`;
}

export function buildStatusEmbed(
  items: Array<{ server: PteroServer; resources: PteroServerResources | null }>,
) {
  const embed = new EmbedBuilder()
    .setTitle('📊 Server Stats')
    .setColor(0x2b2d31)
    .setTimestamp()
    .setFooter({ text: 'Live data • refreshed on command use' });

  for (const item of items) {
    const state = item.resources?.current_state ?? 'offline';
    const resources = item.resources?.resources;

    let value = `**Status:** ${buildStatusText(item.server.suspended, state)}\n`;
    if (resources && state === 'running') {
      value +=
        `**CPU:** ${resources.cpu_absolute.toFixed(2)}% / ${item.server.limits.cpu}%\n` +
        `**RAM:** ${bytesToMB(resources.memory_bytes)} MB / ${item.server.limits.memory} MB\n${ramBar(resources.memory_bytes, item.server.limits.memory)}\n` +
        `**Disk:** ${bytesToMB(resources.disk_bytes)} MB / ${item.server.limits.disk} MB\n` +
        `**Network:** ↑ ${bytesToMB(resources.network_tx_bytes)} MB  ↓ ${bytesToMB(resources.network_rx_bytes)} MB\n` +
        `**Uptime:** ${formatUptime(resources.uptime)}`;
    } else {
      value +=
        `**RAM Limit:** ${item.server.limits.memory} MB\n` +
        `**CPU Limit:** ${item.server.limits.cpu}%\n` +
        `**Disk Limit:** ${item.server.limits.disk} MB\n` +
        '*Start the server to see live stats.*';
    }

    embed.addFields({ name: `🖥️ ${item.server.name}`, value });
  }

  return embed;
}
