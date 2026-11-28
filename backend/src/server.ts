import { app } from './app';
import { env } from './config/env';
import { logger } from './config/logger';
import { prisma } from './services/prisma.service';

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    `HumanAPI backend listening on port ${env.PORT}`,
  );
});

async function gracefulShutdown(signal: string): Promise<void> {
  logger.info({ signal }, 'Shutting down HumanAPI backend gracefully...');
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});
