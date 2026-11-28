import { Prisma, type Collection } from '@prisma/client';
import { prisma } from '../../services/prisma.service';
import { AppError } from '../../utils/errors';
import type { CreateCollectionInput, UpdateCollectionInput } from './collections.schemas';

export type CollectionWithCounts = Collection & {
  _count: {
    records: number;
    endpoints: number;
  };
};

export class CollectionsRepository {
  async listByUserId(userId: string): Promise<CollectionWithCounts[]> {
    return prisma.collection.findMany({
      where: { userId },
      include: {
        _count: {
          select: {
            records: true,
            endpoints: true,
          },
        },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async findByIdAndUserId(id: string, userId: string): Promise<CollectionWithCounts | null> {
    return prisma.collection.findFirst({
      where: { id, userId },
      include: {
        _count: {
          select: {
            records: true,
            endpoints: true,
          },
        },
      },
    });
  }

  async createForUser(userId: string, input: CreateCollectionInput): Promise<CollectionWithCounts> {
    try {
      return await prisma.collection.create({
        data: {
          userId,
          name: input.name,
          description: input.description ?? null,
          fields: input.fields as unknown as Prisma.InputJsonValue,
        },
        include: {
          _count: {
            select: {
              records: true,
              endpoints: true,
            },
          },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(
          409,
          'CONFLICT',
          `A collection named '${input.name}' already exists`,
        );
      }
      throw err;
    }
  }

  async updateForUser(
    id: string,
    userId: string,
    input: UpdateCollectionInput,
  ): Promise<CollectionWithCounts> {
    const existing = await this.findByIdAndUserId(id, userId);
    if (!existing) {
      throw new AppError(404, 'COLLECTION_NOT_FOUND', 'Collection not found');
    }

    try {
      return await prisma.collection.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.fields !== undefined
            ? { fields: input.fields as unknown as Prisma.InputJsonValue }
            : {}),
        },
        include: {
          _count: {
            select: {
              records: true,
              endpoints: true,
            },
          },
        },
      });
    } catch (err) {
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        throw new AppError(
          409,
          'CONFLICT',
          `A collection named '${input.name}' already exists`,
        );
      }
      throw err;
    }
  }

  async deleteForUser(id: string, userId: string): Promise<boolean> {
    const result = await prisma.collection.deleteMany({
      where: { id, userId },
    });
    return result.count > 0;
  }
}

export const collectionsRepository = new CollectionsRepository();
