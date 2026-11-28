import { app } from './app';
import { env, isSupabasePlaceholderConfig } from './config/env';
import { logger } from './config/logger';
import { prisma } from './services/prisma.service';

const server = app.listen(env.PORT, () => {
  logger.info(
    { port: env.PORT, env: env.NODE_ENV },
    `HumanAPI backend listening on port ${env.PORT}`,
  );
  if (isSupabasePlaceholderConfig) {
    logger.warn(
      'backend/.env still contains template placeholder values (SUPABASE_URL / SUPABASE_ANON_KEY / DATABASE_URL). Replace them with your real Supabase project credentials before signing in or running migrations.',
    );
  }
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
