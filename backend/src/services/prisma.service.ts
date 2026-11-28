import { PrismaClient } from '../../generated/prisma';
import { env } from '../config/env';

export {
  Prisma,
  PrismaClient,
  type ApiRequestLog,
  type ApiToken,
  type Collection,
  type CustomEndpoint,
  type DataRecord,
  type User,
} from '../../generated/prisma';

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
