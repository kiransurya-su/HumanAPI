import { app } from './app';
import {
  env,
  isDatabasePlaceholderConfig,
  isSupabasePlaceholderConfig,
} from './config/env';
import { logger } from './config/logger';
import { prisma } from './services/prisma.service';

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    `HumanAPI backend listening on port ${env.PORT}`,
  );
  if (isSupabasePlaceholderConfig) {
    logger.warn(
      'backend/.env still contains placeholder Supabase API keys. Set SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, and SUPABASE_SECRET_KEY.',
    );
  }
  if (isDatabasePlaceholderConfig) {
    logger.warn(
      'backend/.env DATABASE_URL / DIRECT_URL still contain [YOUR-PASSWORD]. Copy the Prisma URLs from Supabase Connect -> ORM -> Prisma and replace [YOUR-PASSWORD] with your DB password, then run `npx prisma migrate deploy --schema=backend/prisma/schema.prisma`.',
    );
  }
});

let isShuttingDown = false;

async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) {
    return;
  }
  isShuttingDown = true;

  logger.info({ signal }, 'Shutting down HumanAPI backend gracefully...');

  const forceExitTimer = setTimeout(() => {
    process.exit(0);
  }, 2000);
  forceExitTimer.unref();

  if (typeof server.closeAllConnections === 'function') {
    server.closeAllConnections();
  }

  server.close(async () => {
    try {
      await prisma.$disconnect();
    } finally {
      process.exit(0);
    }
  });
}

process.on('SIGINT', () => {
  void gracefulShutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void gracefulShutdown('SIGTERM');
});
