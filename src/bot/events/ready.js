'use strict';

const { log } = require('../../utils/logger');

module.exports = {
  name: 'clientReady',
  once: true,

  async execute(client) {
    console.log(`[Bot] Ready — logged in as ${client.user.tag}`);
    await log(
      '🟢 Bot Online',
      `Logged in as **${client.user.tag}**\nServing \`${client.guilds.cache.size}\` guild(s).`,
      0x57f287,
    );
  },
};
