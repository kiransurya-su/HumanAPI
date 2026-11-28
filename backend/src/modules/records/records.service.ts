import type { DataRecord } from '../../services/prisma.service';
import { storageService } from '../../services/storage.service';
import { AppError } from '../../utils/errors';
import {
  parseCollectionFields,
  validateRecordDataAgainstFields,
} from '../../utils/record-validator';
import { collectionsRepository } from '../collections/collections.repository';
import { recordsRepository } from './records.repository';
import type {
  CreateRecordInput,
  ImportRecordsInput,
  ListRecordsQuery,
  UpdateRecordInput,
} from './records.schemas';

export class RecordsService {
  async listByCollection(
    userId: string,
    collectionId: string,
    query: ListRecordsQuery,
  ): Promise<{
    data: DataRecord[];
    meta: { total: number; page: number; limit: number; totalPages: number };
  }> {
    const collection = await collectionsRepository.findByIdAndUserId(collectionId, userId);
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const { items, total } = await recordsRepository.listByCollectionAndUser({
      collectionId: collection.id,
      userId,
      page: query.page,
      limit: query.limit,
    });

    return {
      data: items,
      meta: {
        total,
        page: query.page,
        limit: query.limit,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async getById(userId: string, recordId: string): Promise<DataRecord> {
    const found = await recordsRepository.findByIdAndUser(recordId, userId);
    if (!found) {
      throw new AppError(404, 'NOT_FOUND', 'Record not found');
    }
    const { collection: _collection, ...record } = found;
    return record;
  }

  async createInCollection(
    userId: string,
    collectionId: string,
    input: CreateRecordInput,
  ): Promise<DataRecord> {
    const collection = await collectionsRepository.findByIdAndUserId(collectionId, userId);
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const fields = parseCollectionFields(collection.fields);
    const validatedData = validateRecordDataAgainstFields(input.data, fields);

    return recordsRepository.createForUser({
      userId,
      collectionId: collection.id,
      data: validatedData,
    });
  }

  async updateById(
    userId: string,
    recordId: string,
    input: UpdateRecordInput,
  ): Promise<DataRecord> {
    const existing = await recordsRepository.findByIdAndUser(recordId, userId);
    if (!existing) {
      throw new AppError(404, 'NOT_FOUND', 'Record not found');
    }

    const fields = parseCollectionFields(existing.collection.fields);
    const currentData =
      typeof existing.data === 'object' && existing.data !== null && !Array.isArray(existing.data)
        ? (existing.data as Record<string, unknown>)
        : {};

    const mergedCandidate: Record<string, unknown> = {
      ...currentData,
      ...input.data,
    };

    const validatedData = validateRecordDataAgainstFields(mergedCandidate, fields);

    return recordsRepository.updateForUser({
      id: existing.id,
      userId,
      data: validatedData,
    });
  }

  async deleteById(userId: string, recordId: string): Promise<void> {
    const deleted = await recordsRepository.deleteForUser(recordId, userId);
    if (!deleted) {
      throw new AppError(404, 'NOT_FOUND', 'Record not found');
    }
  }

  async importJsonRecords(
    userId: string,
    collectionId: string,
    input: ImportRecordsInput,
  ): Promise<{ importedCount: number }> {
    const collection = await collectionsRepository.findByIdAndUserId(collectionId, userId);
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const fields = parseCollectionFields(collection.fields);
    const validatedRecords = input.records.map((rawRow, idx) =>
      validateRecordDataAgainstFields(rawRow, fields, `records[${idx}]`),
    );

    const importedCount = await recordsRepository.bulkCreateForUser({
      userId,
      collectionId: collection.id,
      records: validatedRecords,
    });

    return { importedCount };
  }

  async exportJsonRecords(
    userId: string,
    collectionId: string,
    archiveToStorage = false,
  ) {
    const collection = await collectionsRepository.findByIdAndUserId(collectionId, userId);
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    const records = await recordsRepository.findAllByCollectionAndUser(
      collection.id,
      userId,
    );

    const exportBundle = {
      collection: {
        id: collection.id,
        name: collection.name,
        description: collection.description,
        fields: parseCollectionFields(collection.fields),
      },
      exportedAt: new Date().toISOString(),
      count: records.length,
      records: records.map((r) => r.data),
    };

    let storagePath: string | null = null;
    if (archiveToStorage) {
      storagePath = await storageService.uploadExportSnapshot({
        userId,
        collectionId: collection.id,
        jsonPayload: JSON.stringify(exportBundle, null, 2),
      });
    }

    return {
      ...exportBundle,
      ...(storagePath ? { storagePath } : {}),
    };
  }
}

export const recordsService = new RecordsService();
