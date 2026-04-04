'use strict';

require('dotenv').config();

const { startBot }               = require('./bot/client');
const { validateConfig }         = require('./config');
const { startExpress }           = require('./express/server');
const { startInactivityChecker } = require('./utils/inactivityChecker');

validateConfig();

startBot().catch(err => {
  console.error('[Bot] Fatal startup error:', err);
  process.exit(1);
});

startExpress();
startInactivityChecker();
