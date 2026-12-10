import { env, validateEnv } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { startMeetingWorker, stopMeetingWorker } from './workers/meetingWorker.js';

async function startServer() {
  validateEnv({ exitOnError: env.isProduction });

  await connectDB();

  const app = createApp();

  const server = app.listen(env.port, () => {
    console.log(`[Server] MeetFlow API listening on port ${env.port} (${env.nodeEnv})`);
  });

  if (env.nodeEnv !== 'test') {
    startMeetingWorker();
  }

  const shutdown = (signal) => {
    console.log(`[Server] ${signal} received, shutting down gracefully...`);
    stopMeetingWorker();
    server.close(() => {
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Startup] Failed to start server:', err.message);
  process.exit(1);
});
