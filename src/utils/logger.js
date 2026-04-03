'use strict';

const { EmbedBuilder } = require('discord.js');

async function log(title, description, color = 0x5865f2) {
  try {
    const { client } = require('../bot/client');

    if (!client.isReady()) return;

    const channel = await client.channels.fetch(process.env.LOG_CHANNEL_ID).catch(() => null);
    if (!channel?.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setTitle(title)
      .setDescription(description)
      .setColor(color)
      .setTimestamp();

    await channel.send({ embeds: [embed] });
  } catch (err) {
    // Never let a logging failure break a command
    console.error('[Logger] Could not send log message:', err.message);
  }
}

module.exports = { log };
