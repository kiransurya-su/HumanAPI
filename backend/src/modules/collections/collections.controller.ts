import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type {
  CollectionIdParams,
  CreateCollectionInput,
  UpdateCollectionInput,
} from './collections.schemas';
import { collectionsService } from './collections.service';

export class CollectionsController {
  async list(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const items = await collectionsService.listCollections(req.authUser.id);
    sendSuccess(res, items);
  }

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as CollectionIdParams;
    const item = await collectionsService.getCollectionById(id, req.authUser.id);
    sendSuccess(res, item);
  }

  async create(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const created = await collectionsService.createCollection(
      req.authUser.id,
      req.body as CreateCollectionInput,
    );
    sendSuccess(res, created, 201);
  }

  async update(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as CollectionIdParams;
    const updated = await collectionsService.updateCollection(
      id,
      req.authUser.id,
      req.body as UpdateCollectionInput,
    );
    sendSuccess(res, updated);
  }

  async remove(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as CollectionIdParams;
    await collectionsService.deleteCollection(id, req.authUser.id);
    sendSuccess(res, { deleted: true });
  }
}

export const collectionsController = new CollectionsController();
