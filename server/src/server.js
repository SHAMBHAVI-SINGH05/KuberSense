const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');
const mongoose = require('mongoose');

let server;
let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down gracefully.`);

  try {
    if (server?.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await mongoose.disconnect();
    console.log('HTTP server and MongoDB connection closed.');
  } catch (err) {
    console.error('Error during graceful shutdown:', err.message);
    process.exitCode = 1;
  }
}

process.on('SIGTERM', () => { void shutdown('SIGTERM'); });
process.on('SIGINT', () => { void shutdown('SIGINT'); });

async function start() {
  try {
    await connectDB();
    if (shuttingDown) return;

    server = app.listen(env.PORT, '0.0.0.0');
    server.once('listening', () => {
      console.log(`KubeSense API listening on 0.0.0.0:${env.PORT}`);
    });
    server.on('error', (err) => {
      const reason = err.code === 'EADDRINUSE'
        ? `port ${env.PORT} is already in use.`
        : err.message;
      console.error(`Failed to start server: ${reason}`);
      process.exitCode = 1;
      void shutdown('server error');
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exitCode = 1;
    await mongoose.disconnect();
  }
}

start();
