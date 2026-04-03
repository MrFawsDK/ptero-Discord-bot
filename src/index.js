'use strict';

require('dotenv').config();

const { startBot }     = require('./bot/client');
const { startExpress } = require('./express/server');

startBot().catch(err => {
  console.error('[Bot] Fatal startup error:', err);
  process.exit(1);
});

startExpress();
