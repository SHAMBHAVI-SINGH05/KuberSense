const app = require('./app');
const env = require('./config/env');
const connectDB = require('./config/db');

async function start() {
  try {
    await connectDB();
    // Express 5 also calls this function when starting FAILS, so check for an error first.
    app.listen(env.PORT, (err) => {
      if (err) {
        const reason = err.code === 'EADDRINUSE'
          ? `port ${env.PORT} is already in use. Stop the other server (Ctrl+C in its terminal) and try again.`
          : err.message;
        console.error(`Failed to start server: ${reason}`);
        process.exit(1);
      }
      console.log(`KubeSense API listening on http://localhost:${env.PORT}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
