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

// ── Shared payload builders ────────────────────────────────────────────────

/**
 * Build the server list embed.
 * - 1 server  → Manage button directly.
 * - 2+ servers → StringSelectMenu to pick one, then Manage button appears.
 * Returns null if user has no servers.
 */
async function buildListPayload(discordId) {
  const records = db.getServers(discordId);
  if (!records.length) return null;

  const servers = await Promise.all(
    records.map(r => ptero.getServer(r.ptero_server_id)),
  );

  const embed = new EmbedBuilder()
    .setTitle('Your Servers')
    .setDescription(
      servers.length === 1
        ? 'Click **⚙ Manage** to control your server.'
        : 'Pick a server from the menu, then click **⚙ Manage** to control it.',
    )
    .setColor(0x5865f2)
    .setTimestamp();

  for (const server of servers) {
    const status = server.suspended ? '🔴 Suspended' : '🟢 Active';
    embed.addFields({
      name:  server.name,
      value: `Status: ${status}  •  RAM: ${server.limits.memory} MB  •  CPU: ${server.limits.cpu}%  •  Disk: ${server.limits.disk} MB\nUUID: \`${server.uuid}\``,
    });
  }

  const components = [];

  if (servers.length === 1) {
    // Single server — one Manage button, no menu needed
    components.push(
      new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`manage_${servers[0].uuid}`)
          .setLabel('⚙ Manage')
          .setStyle(ButtonStyle.Secondary),
      ),
    );
  } else {
    // Multiple servers — select menu (up to 25 options)
    const menu = new StringSelectMenuBuilder()
      .setCustomId('select_server')
      .setPlaceholder('Choose a server to manage…')
      .addOptions(
        servers.slice(0, 25).map(s =>
          new StringSelectMenuOptionBuilder()
            .setLabel(s.name)
            .setValue(s.uuid)
            .setDescription(s.suspended ? 'Suspended' : 'Active'),
        ),
      );
    components.push(new ActionRowBuilder().addComponents(menu));
  }

  return { embeds: [embed], components };
}

/** Build the manage view for a specific server UUID. Returns null if user doesn't own it. */
async function buildManagePayload(discordId, uuid) {
  const record = db.getServerByUuid(uuid);
  if (!record || record.discord_id !== discordId) return null;

  const server    = await ptero.getServer(record.ptero_server_id);
  const suspended = server.suspended;
  const status    = suspended ? '🔴 Suspended' : '🟢 Active';

  const embed = new EmbedBuilder()
    .setTitle(`Managing: ${server.name}`)
    .addFields(
      { name: 'Status', value: status,                         inline: true },
      { name: 'RAM',    value: `${server.limits.memory} MB`,  inline: true },
      { name: 'CPU',    value: `${server.limits.cpu} %`,      inline: true },
      { name: 'Disk',   value: `${server.limits.disk} MB`,    inline: true },
      { name: 'UUID',   value: `\`${server.uuid}\``,          inline: false },
    )
    .setColor(suspended ? 0xed4245 : 0x5865f2)
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`power_start_${uuid}`)
      .setLabel('▶ Start')
      .setStyle(ButtonStyle.Success)
      .setDisabled(suspended),
    new ButtonBuilder()
      .setCustomId(`power_stop_${uuid}`)
      .setLabel('⏹ Stop')
      .setStyle(ButtonStyle.Danger)
      .setDisabled(suspended),
    new ButtonBuilder()
      .setCustomId(`power_restart_${uuid}`)
      .setLabel('🔄 Restart')
      .setStyle(ButtonStyle.Primary)
      .setDisabled(suspended),
    new ButtonBuilder()
      .setCustomId('back_servers')
      .setLabel('← Back')
      .setStyle(ButtonStyle.Secondary),
  );

  return { embeds: [embed], components: [row] };
}

// ── Slash command ──────────────────────────────────────────────────────────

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

    if (!db.getServers(discordId).length) {
      return interaction.editReply({
        content: 'You do not have a server yet. Use `/create` to deploy one.',
      });
    }

    try {
      const payload = await buildListPayload(discordId);
      return interaction.editReply(payload);
    } catch (err) {
      console.error('[/servers]', err.response?.data ?? err.message);
      return interaction.editReply({
        content: 'Could not fetch your servers. Please try again later.',
      });
    }
  },
};
