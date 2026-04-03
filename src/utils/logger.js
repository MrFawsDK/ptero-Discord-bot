'use strict';

const { EmbedBuilder } = require('discord.js');

/**
 * Send a formatted embed to the configured log channel.
 * Uses a lazy require of the bot client to avoid circular-dependency issues.
 *
 * @param {string} title
 * @param {string} description
 * @param {number} [color=0x5865F2]  Discord embed colour (hex integer)
 */
async function log(title, description, color = 0x5865f2) {
  try {
    // Lazy require — by call-time the client module is fully initialised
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
