import type { User } from '@prisma/client';
import { prisma } from '../../services/prisma.service';
import type { UpdateProfileInput } from './users.schemas';

export class UsersRepository {
  async upsertUser(params: {
    userId: string;
    email: string;
    displayName?: string | null;
  }): Promise<User> {
    return prisma.user.upsert({
      where: { id: params.userId },
      update: {
        email: params.email,
        ...(params.displayName !== undefined && params.displayName !== null
          ? { displayName: params.displayName }
          : {}),
      },
      create: {
        id: params.userId,
        email: params.email,
        displayName: params.displayName ?? null,
      },
    });
  }

  async findById(userId: string): Promise<User | null> {
    return prisma.user.findUnique({
      where: { id: userId },
    });
  }

  async updateById(userId: string, input: UpdateProfileInput): Promise<User> {
    return prisma.user.update({
      where: { id: userId },
      data: {
        ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      },
    });
  }
}

export const usersRepository = new UsersRepository();
