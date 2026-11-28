import type { User } from '@prisma/client';
import { usersRepository } from '../users/users.repository';

export class AuthRepository {
  async syncUserRecord(params: {
    userId: string;
    email: string;
    displayName?: string | null;
  }): Promise<User> {
    return usersRepository.upsertUser(params);
  }
}

export const authRepository = new AuthRepository();
