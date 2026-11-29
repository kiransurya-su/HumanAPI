import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { apiTokensController } from './api-tokens.controller';
import {
  deleteApiTokenQuerySchema,
  tokenIdParamsSchema,
} from './api-tokens.schemas';

export const apiTokensRouter = Router();

// Plane A only: Supabase owner JWT required to manage tokens
apiTokensRouter.use(requireSupabaseJwt);

apiTokensRouter.get(
  '/',
  asyncHandler((req, res) => apiTokensController.listAll(req, res)),
);

apiTokensRouter.post(
  '/:id/revoke',
  validateRequest({ params: tokenIdParamsSchema }),
  asyncHandler((req, res) => apiTokensController.revoke(req, res)),
);

apiTokensRouter.post(
  '/:id/regenerate',
  validateRequest({ params: tokenIdParamsSchema }),
  asyncHandler((req, res) => apiTokensController.regenerate(req, res)),
);

apiTokensRouter.delete(
  '/:id',
  validateRequest({
    params: tokenIdParamsSchema,
    query: deleteApiTokenQuerySchema,
  }),
  asyncHandler((req, res) => apiTokensController.remove(req, res)),
);
