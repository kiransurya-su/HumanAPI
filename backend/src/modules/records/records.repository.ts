import type { Collection, DataRecord, Prisma } from '@prisma/client';
import { prisma } from '../../services/prisma.service';

export type DataRecordWithCollection = DataRecord & {
  collection: Collection;
};

export class RecordsRepository {
  async listByCollectionAndUser(params: {
    collectionId: string;
    userId: string;
    page: number;
    limit: number;
  }): Promise<{ items: DataRecord[]; total: number }> {
    const skip = (params.page - 1) * params.limit;

    const [items, total] = await Promise.all([
      prisma.dataRecord.findMany({
        where: {
          collectionId: params.collectionId,
          userId: params.userId,
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: params.limit,
      }),
      prisma.dataRecord.count({
        where: {
          collectionId: params.collectionId,
          userId: params.userId,
        },
      }),
    ]);

    return { items, total };
  }

  async findAllByCollectionAndUser(
    collectionId: string,
    userId: string,
  ): Promise<DataRecord[]> {
    return prisma.dataRecord.findMany({
      where: { collectionId, userId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async findByIdAndUser(
    id: string,
    userId: string,
  ): Promise<DataRecordWithCollection | null> {
    return prisma.dataRecord.findFirst({
      where: { id, userId },
      include: { collection: true },
    });
  }

  async createForUser(params: {
    userId: string;
    collectionId: string;
    data: Record<string, unknown>;
  }): Promise<DataRecord> {
    return prisma.dataRecord.create({
      data: {
        userId: params.userId,
        collectionId: params.collectionId,
        data: params.data as Prisma.InputJsonValue,
      },
    });
  }

  async bulkCreateForUser(params: {
    userId: string;
    collectionId: string;
    records: Array<Record<string, unknown>>;
  }): Promise<number> {
    const result = await prisma.dataRecord.createMany({
      data: params.records.map((recordData) => ({
        userId: params.userId,
        collectionId: params.collectionId,
        data: recordData as Prisma.InputJsonValue,
      })),
    });
    return result.count;
  }

  async updateForUser(params: {
    id: string;
    userId: string;
    data: Record<string, unknown>;
  }): Promise<DataRecord> {
    // Ownership was verified via findByIdAndUser; enforce userId in write guard as well
    const updatedCount = await prisma.dataRecord.updateMany({
      where: { id: params.id, userId: params.userId },
      data: {
        data: params.data as Prisma.InputJsonValue,
      },
    });

    if (updatedCount.count === 0) {
      throw new Error('Record ownership check failed during update');
    }

    const updated = await prisma.dataRecord.findFirst({
      where: { id: params.id, userId: params.userId },
    });

    if (!updated) {
      throw new Error('Updated record not found');
    }

    return updated;
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    const deleted = await prisma.dataRecord.deleteMany({
      where: { id, userId },
    });
    return deleted.count > 0;
  }
}

export const recordsRepository = new RecordsRepository();
