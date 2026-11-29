import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { endpointsController } from './endpoints.controller';
import { apiTokensController } from '../api-tokens/api-tokens.controller';
import { createApiTokenSchema } from '../api-tokens/api-tokens.schemas';
import {
  createEndpointSchema,
  endpointIdParamsSchema,
  endpointLogsQuerySchema,
  endpointPreviewQuerySchema,
  listEndpointsQuerySchema,
  previewDraftEndpointSchema,
  updateEndpointSchema,
} from './endpoints.schemas';

export const endpointsRouter = Router();

// Plane A only: Supabase owner JWT required on all endpoint management routes
endpointsRouter.use(requireSupabaseJwt);

endpointsRouter.get(
  '/',
  validateRequest({ query: listEndpointsQuerySchema }),
  asyncHandler((req, res) => endpointsController.list(req, res)),
);

endpointsRouter.post(
  '/preview',
  validateRequest({ body: previewDraftEndpointSchema }),
  asyncHandler((req, res) => endpointsController.previewDraft(req, res)),
);

endpointsRouter.post(
  '/',
  validateRequest({ body: createEndpointSchema }),
  asyncHandler((req, res) => endpointsController.create(req, res)),
);

endpointsRouter.get(
  '/:id',
  validateRequest({ params: endpointIdParamsSchema }),
  asyncHandler((req, res) => endpointsController.getById(req, res)),
);

endpointsRouter.patch(
  '/:id',
  validateRequest({ params: endpointIdParamsSchema, body: updateEndpointSchema }),
  asyncHandler((req, res) => endpointsController.update(req, res)),
);

endpointsRouter.delete(
  '/:id',
  validateRequest({ params: endpointIdParamsSchema }),
  asyncHandler((req, res) => endpointsController.remove(req, res)),
);

endpointsRouter.get(
  '/:id/preview',
  validateRequest({
    params: endpointIdParamsSchema,
    query: endpointPreviewQuerySchema,
  }),
  asyncHandler((req, res) => endpointsController.previewSaved(req, res)),
);

endpointsRouter.get(
  '/:id/logs',
  validateRequest({
    params: endpointIdParamsSchema,
    query: endpointLogsQuerySchema,
  }),
  asyncHandler((req, res) => endpointsController.listLogs(req, res)),
);

endpointsRouter.get(
  '/:id/tokens',
  validateRequest({ params: endpointIdParamsSchema }),
  asyncHandler((req, res) => apiTokensController.listByEndpoint(req, res)),
);

endpointsRouter.post(
  '/:id/tokens',
  validateRequest({
    params: endpointIdParamsSchema,
    body: createApiTokenSchema,
  }),
  asyncHandler((req, res) => apiTokensController.createForEndpoint(req, res)),
);
