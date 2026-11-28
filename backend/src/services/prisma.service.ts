import { PrismaClient } from '@prisma/client';
import { env } from '../config/env';

declare global {
  // eslint-disable-next-line no-var
  var __humanApiPrisma: PrismaClient | undefined;
}

export const prisma: PrismaClient =
  global.__humanApiPrisma ??
  new PrismaClient({
    log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env.NODE_ENV !== 'production') {
  global.__humanApiPrisma = prisma;
}
