import { AppError } from '../../utils/errors';
import {
  parseCollectionFields,
  type CollectionFieldDefinition,
} from '../../utils/record-validator';
import {
  collectionsRepository,
  type CollectionWithCounts,
} from './collections.repository';
import type { CreateCollectionInput, UpdateCollectionInput } from './collections.schemas';

export interface CollectionDto {
  id: string;
  userId: string;
  name: string;
  description: string | null;
  fields: CollectionFieldDefinition[];
  recordsCount: number;
  endpointsCount: number;
  createdAt: Date;
  updatedAt: Date;
}

function toCollectionDto(col: CollectionWithCounts): CollectionDto {
  return {
    id: col.id,
    userId: col.userId,
    name: col.name,
    description: col.description,
    fields: parseCollectionFields(col.fields),
    recordsCount: col._count.records,
    endpointsCount: col._count.endpoints,
    createdAt: col.createdAt,
    updatedAt: col.updatedAt,
  };
}

export class CollectionsService {
  async listCollections(userId: string): Promise<CollectionDto[]> {
    const collections = await collectionsRepository.listByUserId(userId);
    return collections.map(toCollectionDto);
  }

  async getCollectionById(id: string, userId: string): Promise<CollectionDto> {
    const collection = await collectionsRepository.findByIdAndUserId(id, userId);
    if (!collection) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }
    return toCollectionDto(collection);
  }

  async createCollection(userId: string, input: CreateCollectionInput): Promise<CollectionDto> {
    const created = await collectionsRepository.createForUser(userId, input);
    return toCollectionDto(created);
  }

  async updateCollection(
    id: string,
    userId: string,
    input: UpdateCollectionInput,
  ): Promise<CollectionDto> {
    const updated = await collectionsRepository.updateForUser(id, userId, input);
    return toCollectionDto(updated);
  }

  async deleteCollection(id: string, userId: string): Promise<void> {
    const deleted = await collectionsRepository.deleteForUser(id, userId);
    if (!deleted) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }
  }
}

export const collectionsService = new CollectionsService();
