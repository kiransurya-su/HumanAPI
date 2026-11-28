import type { Request, Response } from 'express';
import { AppError } from '../../utils/errors';
import { sendSuccess } from '../../utils/response';
import type {
  CollectionRecordsParams,
  CreateRecordInput,
  ExportRecordsQuery,
  ImportRecordsInput,
  ListRecordsQuery,
  RecordIdParams,
  UpdateRecordInput,
} from './records.schemas';
import { recordsService } from './records.service';

export class RecordsController {
  async listByCollection(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { collectionId } = req.params as unknown as CollectionRecordsParams;
    const query = req.query as unknown as ListRecordsQuery;
    const result = await recordsService.listByCollection(
      req.authUser.id,
      collectionId,
      query,
    );
    res.status(200).json(result);
  }

  async createInCollection(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { collectionId } = req.params as unknown as CollectionRecordsParams;
    const created = await recordsService.createInCollection(
      req.authUser.id,
      collectionId,
      req.body as CreateRecordInput,
    );
    sendSuccess(res, created, 201);
  }

  async importJson(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { collectionId } = req.params as unknown as CollectionRecordsParams;
    const result = await recordsService.importJsonRecords(
      req.authUser.id,
      collectionId,
      req.body as ImportRecordsInput,
    );
    sendSuccess(res, result, 201);
  }

  async exportJson(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { collectionId } = req.params as unknown as CollectionRecordsParams;
    const { archive } = req.query as unknown as ExportRecordsQuery;
    const bundle = await recordsService.exportJsonRecords(
      req.authUser.id,
      collectionId,
      archive,
    );
    sendSuccess(res, bundle);
  }

  async getById(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as RecordIdParams;
    const record = await recordsService.getById(req.authUser.id, id);
    sendSuccess(res, record);
  }

  async updateById(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as RecordIdParams;
    const updated = await recordsService.updateById(
      req.authUser.id,
      id,
      req.body as UpdateRecordInput,
    );
    sendSuccess(res, updated);
  }

  async deleteById(req: Request, res: Response): Promise<void> {
    if (!req.authUser) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required');
    }
    const { id } = req.params as unknown as RecordIdParams;
    await recordsService.deleteById(req.authUser.id, id);
    sendSuccess(res, { deleted: true });
  }
}

export const recordsController = new RecordsController();
