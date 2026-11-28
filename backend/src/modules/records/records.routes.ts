import { Router } from 'express';
import { requireSupabaseJwt } from '../../middleware/jwt-auth.middleware';
import { validateRequest } from '../../middleware/validate.middleware';
import { asyncHandler } from '../../utils/async-handler';
import { recordsController } from './records.controller';
import {
  collectionRecordsParamsSchema,
  createRecordSchema,
  exportRecordsQuerySchema,
  importRecordsSchema,
  listRecordsQuerySchema,
  recordIdParamsSchema,
  updateRecordSchema,
} from './records.schemas';

/**
 * Nested under `/api/v1/collections/:collectionId/records`
 */
export const collectionRecordsRouter = Router({ mergeParams: true });

collectionRecordsRouter.use(requireSupabaseJwt);

collectionRecordsRouter.get(
  '/',
  validateRequest({
    params: collectionRecordsParamsSchema,
    query: listRecordsQuerySchema,
  }),
  asyncHandler((req, res) => recordsController.listByCollection(req, res)),
);

collectionRecordsRouter.post(
  '/',
  validateRequest({
    params: collectionRecordsParamsSchema,
    body: createRecordSchema,
  }),
  asyncHandler((req, res) => recordsController.createInCollection(req, res)),
);

collectionRecordsRouter.post(
  '/import',
  validateRequest({
    params: collectionRecordsParamsSchema,
    body: importRecordsSchema,
  }),
  asyncHandler((req, res) => recordsController.importJson(req, res)),
);

collectionRecordsRouter.get(
  '/export',
  validateRequest({
    params: collectionRecordsParamsSchema,
    query: exportRecordsQuerySchema,
  }),
  asyncHandler((req, res) => recordsController.exportJson(req, res)),
);

/**
 * Direct record routes at `/api/v1/records/:id`
 */
export const recordsRouter = Router();

recordsRouter.use(requireSupabaseJwt);

recordsRouter.get(
  '/:id',
  validateRequest({ params: recordIdParamsSchema }),
  asyncHandler((req, res) => recordsController.getById(req, res)),
);

recordsRouter.patch(
  '/:id',
  validateRequest({
    params: recordIdParamsSchema,
    body: updateRecordSchema,
  }),
  asyncHandler((req, res) => recordsController.updateById(req, res)),
);

recordsRouter.delete(
  '/:id',
  validateRequest({ params: recordIdParamsSchema }),
  asyncHandler((req, res) => recordsController.deleteById(req, res)),
);
