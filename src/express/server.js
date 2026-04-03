'use strict';

const express = require('express');

const app = express();
app.use(express.json());

// â”€â”€ Routes â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

function startExpress() {
  const server = app.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    console.log(`[Express] Listening on http://127.0.0.1:${port}`);
  });

  server.on('error', err => {
    console.error('[Express] Server error:', err.message);
  });
}

module.exports = { app, startExpress };
