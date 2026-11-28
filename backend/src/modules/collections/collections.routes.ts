import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { collectionRecordsRouter } from '../records/records.routes';
import { collectionsController } from './collections.controller';
import {
  collectionIdParamsSchema,
  createCollectionSchema,
  updateCollectionSchema,
} from './collections.schemas';

export const collectionsRouter = Router();

collectionsRouter.use(requireSupabaseJwt);

collectionsRouter.get(
  '/',
  asyncHandler((req, res) => collectionsController.list(req, res)),
);

collectionsRouter.post(
  '/',
  validateRequest({ body: createCollectionSchema }),
  asyncHandler((req, res) => collectionsController.create(req, res)),
);

collectionsRouter.get(
  '/:id',
  validateRequest({ params: collectionIdParamsSchema }),
  asyncHandler((req, res) => collectionsController.getById(req, res)),
);

collectionsRouter.patch(
  '/:id',
  validateRequest({ params: collectionIdParamsSchema, body: updateCollectionSchema }),
  asyncHandler((req, res) => collectionsController.update(req, res)),
);

collectionsRouter.delete(
  '/:id',
  validateRequest({ params: collectionIdParamsSchema }),
  asyncHandler((req, res) => collectionsController.remove(req, res)),
);

collectionsRouter.use('/:collectionId/records', collectionRecordsRouter);
