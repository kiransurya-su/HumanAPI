import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { corsOptions } from './config/cors';
import { buildOpenApiDocument } from './docs/openapi';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';
import { enforceHttpsInProduction } from './middleware/https-redirect.middleware';
import { managementRateLimiter } from './middleware/rate-limit.middleware';
import { requestLogger } from './middleware/request-logger.middleware';
import { analyticsRouter } from './modules/analytics/analytics.routes';
import { apiTokensRouter } from './modules/api-tokens/api-tokens.routes';
import { authRouter } from './modules/auth/auth.routes';
import { collectionsRouter } from './modules/collections/collections.routes';
import { publicDataRouter } from './modules/data-execution/data-execution.routes';
import { endpointsRouter } from './modules/endpoints/endpoints.routes';
import { recordsRouter } from './modules/records/records.routes';
import { usersRouter } from './modules/users/users.routes';

export function createApp(): Express {
  const app = express();

  // Required behind Render / Railway reverse proxies for accurate client IP & HTTPS detection
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(enforceHttpsInProduction);
  app.use(helmet());
  app.use((_req, res, next) => {
    res.setHeader(
      'Permissions-Policy',
      'camera=(), microphone=(), geolocation=(), payment=()',
    );
    next();
  });
  app.use(express.json({ limit: '1mb' }));
  app.use(requestLogger);

  // Plane B: Public read-only consumer data gateway (scoped `hapi_*` token auth + public GET CORS)
  app.use('/v1/data', publicDataRouter);

  // Strict allowlist CORS for Plane A Control Plane & health routes
  app.use(cors(corsOptions));

  app.get('/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'humanapi-backend',
      version: '0.1.0',
      timestamp: new Date().toISOString(),
    });
  });

  // Interactive OpenAPI 3.0 Documentation & Spec Discovery
  app.get('/api/docs.json', (req, res) => {
    const serverUrl = `${req.protocol}://${req.get('host') || 'localhost:4000'}`;
    res.status(200).json(buildOpenApiDocument(serverUrl));
  });
  app.use(
    '/api/docs',
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'", "'unsafe-inline'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          imgSrc: ["'self'", 'data:'],
        },
      },
    }),
    swaggerUi.serve,
    swaggerUi.setup(undefined, {
      customSiteTitle: 'HumanAPI · OpenAPI Reference',
      swaggerOptions: {
        url: '/api/docs.json',
        persistAuthorization: true,
      },
    }),
  );

  // Auth routes (supported at both /auth/* and /api/v1/auth/*)
  app.use('/auth', authRouter);
  app.use('/api/v1/auth', authRouter);

  // Plane A: Management API (Supabase JWT verified per module router)
  app.use('/api/v1', managementRateLimiter);
  app.use('/api/v1/users', usersRouter);
  app.use('/api/v1/collections', collectionsRouter);
  app.use('/api/v1/records', recordsRouter);
  app.use('/api/v1/endpoints', endpointsRouter);
  app.use('/api/v1/tokens', apiTokensRouter);
  app.use('/api/v1/analytics', analyticsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

export const app = createApp();
