'use strict';

const express = require('express');

const app = express();
app.use(express.json());

// ── Routes ─────────────────────────────────────────────────────────────────

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// ── Startup ────────────────────────────────────────────────────────────────

function startExpress() {
  // Port 0 tells the OS to assign any free port automatically
  const server = app.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    console.log(`[Express] Listening on http://127.0.0.1:${port}`);
  });

  server.on('error', err => {
    console.error('[Express] Server error:', err.message);
  });
}

module.exports = { app, startExpress };
