import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { analyticsController } from './analytics.controller';
import { analyticsSummaryQuerySchema } from './analytics.schemas';

export const analyticsRouter = Router();

analyticsRouter.use(requireSupabaseJwt);

analyticsRouter.get(
  '/summary',
  validateRequest({ query: analyticsSummaryQuerySchema }),
  asyncHandler((req, res) => analyticsController.getSummary(req, res)),
);
