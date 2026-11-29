import cors from 'cors';
import { Router, type Request, type Response } from 'express';
import {
  recordPlaneBRequestLog,
  requireScopedApiToken,
} from '../../middleware/api-token-auth.middleware';
import { publicDataRateLimiter } from '../../middleware/rate-limit.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { AppError } from '../../utils/errors';
import { apiTokensRepository } from '../api-tokens/api-tokens.repository';
import {
  executeParameterizedJsonbQuery,
  parseAndValidatePublicQuery,
} from './query-engine';

export const publicDataRouter = Router();

// Plane B is designed for external consumer apps (portfolios, dashboards, scripts)
// authenticating via read-only Bearer `hapi_*` tokens (no cookies).
publicDataRouter.use(
  cors({
    origin: '*',
    methods: ['GET', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'X-API-Key', 'Accept', 'Content-Type'],
    maxAge: 86400,
  }),
);

publicDataRouter.get(
  '/:slug',
  requireScopedApiToken,
  publicDataRateLimiter,
  asyncHandler(async (req: Request, res: Response) => {
    const ctx = req.planeBContext;
    if (!ctx) {
      throw new AppError(401, 'INVALID_TOKEN', 'Missing Plane B execution context');
    }

    try {
      const plan = parseAndValidatePublicQuery(
        req.query as Record<string, unknown>,
        {
          userId: ctx.userId,
          collectionId: ctx.collectionId,
          selectedFields: ctx.selectedFields,
          allowedFilters: ctx.allowedFilters,
          defaultSort: ctx.defaultSort,
          collectionFields: ctx.collectionFields,
        },
      );

      const result = await executeParameterizedJsonbQuery(
        {
          userId: ctx.userId,
          collectionId: ctx.collectionId,
          selectedFields: ctx.selectedFields,
          allowedFilters: ctx.allowedFilters,
          defaultSort: ctx.defaultSort,
          collectionFields: ctx.collectionFields,
        },
        plan,
      );

      // Update token `lastUsedAt` and persist telemetry log
      await Promise.all([
        apiTokensRepository.touchLastUsedAt(ctx.tokenId),
        recordPlaneBRequestLog({
          userId: ctx.userId,
          endpointId: ctx.endpointId,
          tokenId: ctx.tokenId,
          status: 200,
          latencyMs: Date.now() - ctx.startedAt,
          errorCode: null,
        }),
      ]);

      res.status(200).json(result);
    } catch (err) {
      const status = err instanceof AppError ? err.statusCode : 500;
      const errorCode = err instanceof AppError ? err.code : 'INTERNAL_ERROR';

      await recordPlaneBRequestLog({
        userId: ctx.userId,
        endpointId: ctx.endpointId,
        tokenId: ctx.tokenId,
        status,
        latencyMs: Date.now() - ctx.startedAt,
        errorCode,
      });

      throw err;
    }
  }),
);
