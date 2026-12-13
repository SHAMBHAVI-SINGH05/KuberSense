const express = require('express');
const mongoose = require('mongoose');

const router = express.Router();

// Mongoose stores the connection state as a number; translate it to words.
const DB_STATES = { 0: 'disconnected', 1: 'connected', 2: 'connecting', 3: 'disconnecting' };

router.get('/', (req, res) => {
  const db = DB_STATES[mongoose.connection.readyState] || 'unknown';
  const ready = mongoose.connection.readyState === 1;

  res.status(ready ? 200 : 503).json({
    status: ready ? 'ok' : 'not_ready',
    ready,
    db,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

module.exports = router;
