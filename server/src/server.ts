import http from 'http';
import app from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase } from './config/database';
import { initSocketServer } from './services/socket.service';
import { runScheduledAutomations } from './services/automation.service';

const startServer = async () => {
  await connectDatabase();

  const server = http.createServer(app);
  initSocketServer(server);

  server.listen(env.PORT, () => {
    logger.info(`HillsBuzz CRM API running on http://localhost:${env.PORT}`);
    logger.info(`Swagger API Docs at http://localhost:${env.PORT}/api/docs`);
  });

  // Periodic background automation check every 30 minutes
  const automationTimer = setInterval(() => {
    runScheduledAutomations().catch((err) => logger.error({ err }, 'Automation run error'));
  }, 30 * 60 * 1000);

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    clearInterval(automationTimer);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
};

startServer().catch((err) => {
  logger.error({ err }, 'Failed to start server');
  process.exit(1);
});
