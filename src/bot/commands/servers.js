'use strict';

const {
  SlashCommandBuilder,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  MessageFlags,
} = require('discord.js');
const db    = require('../../database/db');
const ptero = require('../../pterodactyl/api');
const { log } = require('../../utils/logger');

function buildStatusText(suspended, currentState) {
  if (suspended) return '🔴 Suspended';
  switch (currentState) {
    case 'running':  return '🟢 Online';
    case 'starting': return '🟡 Starting';
    case 'stopping': return '🟡 Stopping';
    default:         return '🔴 Offline';
  }
}

async function buildListPayload(discordId) {
  const userRecord = db.getUser(discordId);
  if (!userRecord) return null;

  const pteroServers = await ptero.getUserServers(userRecord.ptero_user_id);
  if (!pteroServers.length) return null;

  const dbRecords  = db.getServers(discordId);
  const manageable = new Set(dbRecords.map(r => r.ptero_server_uuid));

  const serverData = await Promise.all(
    pteroServers.map(async server => {
      const resources = await ptero.getServerResources(server.uuid).catch(() => null);
      return { server, resources, canManage: manageable.has(server.uuid) };
    }),
  );

  const embed = new EmbedBuilder()
    .setTitle('🖥️ Your Servers')
    .setDescription(
      serverData.length === 1
        ? 'Click **⚙ Manage** to control your server.'
        : 'Pick a server from the menu below, then click **⚙ Manage** to control it.',
    )
    .setColor(0x5865f2)
    .setTimestamp();

  for (const { server, resources, canManage } of serverData) {
    const status = buildStatusText(server.suspended, resources?.current_state);
    const manageNote = canManage ? '' : '  •  *view only*';
    embed.addFields({
      name:  server.name,
      value:
        `**Status:** ${status}${manageNote}\n` +
        `**RAM:** ${server.limits.memory} MB  •  **CPU:** ${server.limits.cpu}%  •  **Disk:** ${server.limits.disk} MB\n` +
        `**UUID:** \`${server.uuid}\``,
    });
  }

  const manageableData = serverData.filter(d => d.canManage);
  const components = [];

  if (manageableData.length === 1 && serverData.length === 1) {
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`manage_${manageableData[0].server.uuid}`)
          .setLabel('⚙ Manage')
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  } else if (manageableData.length > 0) {
    const menu = new StringSelectMenuBuilder()
      .setCustomId('select_server')
      .setPlaceholder('Choose a server to manage…')
      .addOptions(
        manageableData.slice(0, 25).map(({ server, resources }) =>
          new StringSelectMenuOptionBuilder()
            .setLabel(server.name)
            .setValue(server.uuid)
            .setDescription(buildStatusText(server.suspended, resources?.current_state)),
        ),
      );
    components.push(new ActionRowBuilder().addComponents(menu));
  }

  return { embeds: [embed], components };
}

async function buildManagePayload(discordId, uuid) {
  const userRecord = db.getUser(discordId);
  if (!userRecord) return null;

  const pteroServers = await ptero.getUserServers(userRecord.ptero_user_id);
  const server = pteroServers.find(s => s.uuid === uuid);
  if (!server) return null;

  const resources = await ptero.getServerResources(server.uuid).catch(() => null);
  const suspended = server.suspended;
  const state     = resources?.current_state ?? 'stopped';
  const status    = buildStatusText(suspended, state);

  const isRunning  = !suspended && (state === 'running' || state === 'starting');
  const isStopped  = suspended || state === 'stopped' || state === 'offline';

  const embed = new EmbedBuilder()
    .setTitle(`Managing: ${server.name}`)
    .addFields(
      { name: 'Status', value: status,                         inline: true },
      { name: 'RAM',    value: `${server.limits.memory} MB`,  inline: true },
      { name: 'CPU',    value: `${server.limits.cpu} %`,      inline: true },
      { name: 'Disk',   value: `${server.limits.disk} MB`,    inline: true },
      { name: 'UUID',   value: `\`${server.uuid}\``,          inline: false },
    )
    .setColor(suspended ? 0xed4245 : isRunning ? 0x57f287 : 0x5865f2)
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`power_start_${uuid}`)
      .setLabel('▶ Start')
      .setStyle(ButtonStyle.Success)
      .setDisabled(isRunning || suspended),
    new ButtonBuilder()
      .setCustomId(`power_stop_${uuid}`)
      .setLabel('⏹ Stop')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(isStopped),
    new ButtonBuilder()
      .setCustomId(`power_restart_${uuid}`)
      .setLabel('🔄 Restart')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(isStopped),
    new ButtonBuilder()
      .setCustomId('back_servers')
      .setLabel('← Back')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row] };
}

module.exports = {
  buildListPayload,
  buildManagePayload,

  data: new SlashCommandBuilder()
    .setName('servers')
    .setDescription('List your servers and manage their power state'),

  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    const discordId = interaction.user.id;

    if (!db.getUser(discordId)) {
      return interaction.editReply({ content: 'You need to register first. Use `/register`.' });
    }

    try {
      const payload = await buildListPayload(discordId);
      if (!payload) {
        return interaction.editReply({
          content: 'You do not have any servers yet. Use `/create` to deploy one.',
        });
      }
      const serverCount = payload.embeds[0].data.fields?.length ?? 0;
      await log(
        '📋 Servers Viewed',
        `**User:** <@${discordId}> (\`${interaction.user.username}\`)\n` +
        `**Servers:** \`${serverCount}\` server(s) listed.`,
        0x5865f2,
      );
      return interaction.editReply(payload);
    } catch (err) {
      console.error('[/servers]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your servers. Please try again later.',
      });
    }
  },
};
