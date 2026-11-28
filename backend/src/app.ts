import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { corsOptions } from './config/cors';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { enforceHttpsInProduction } from './middleware/https-redirect.middleware';
import { managementRateLimiter } from './middleware/rate-limit.middleware';
import { requestLogger } from './middleware/request-logger.middleware';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { authRouter } from './modules/auth/auth.routes';
import { collectionsRouter } from './modules/collections/collections.routes';
import { recordsRouter } from './modules/records/records.routes';
import { usersRouter } from './modules/users/users.routes';

export function createApp(): Express {
  const app = express();

  // Required behind Render / Railway reverse proxies for accurate client IP & HTTPS detection
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(enforceHttpsInProduction);
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'humanapi-backend',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Auth routes (supported at both /auth/* and /api/v1/auth/*)
  app.use('/auth', authRouter);
  app.use('/api/v1/auth', authRouter);

  // Plane A: Management API (Supabase JWT verified per module router)
  app.use('/api/v1', managementRateLimiter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/collections', collectionsRouter);
  app.use('/api/v1/records', recordsRouter);
  app.use('/api/v1/analytics', analyticsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
