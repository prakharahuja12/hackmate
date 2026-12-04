import http from 'node:http';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDb, disconnectDb } from './db/connect.js';
import { createApp } from './app.js';
import { runReminderTick } from './jobs/reminders.js';
import { initSocketServer } from './realtime/socket.js';
import './db/models/index.js';

async function main() {
  const env = getEnv();
  await connectDb();

  const app = createApp();
  const server = http.createServer(app);
  initSocketServer(server);

  const reminderTimer = setInterval(() => {
    runReminderTick().catch((err) => logger.error({ err }, 'Reminder tick error'));
  }, env.REMINDER_TICK_SECONDS * 1000);

  server.listen(env.PORT, () => {
    logger.info(`HackMate API listening on http://localhost:${env.PORT}`);
  });

  const shutdown = async () => {
    logger.info('Shutting down...');
    clearInterval(reminderTimer);
    server.close();
    await disconnectDb();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
