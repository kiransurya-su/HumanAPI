import type { User } from '../../services/prisma.service';
import type { VerifiedAuthUser } from '../../services/supabase.service';
import { AppError } from '../../utils/errors';
import { usersRepository } from './users.repository';
import type { UpdateProfileInput } from './users.schemas';

export class UsersService {
  async syncAuthenticatedUser(authUser: VerifiedAuthUser): Promise<User> {
    return usersRepository.upsertUser({
      userId: authUser.id,
      email: authUser.email,
      displayName: authUser.displayName,
    });
  }

  async getProfile(userId: string): Promise<User> {
    const user = await usersRepository.findById(userId);
    if (!user) {
      throw new AppError(404, 'NOT_FOUND', 'User profile not found');
    }
    return user;
  }

  async updateProfile(userId: string, input: UpdateProfileInput): Promise<User> {
    return usersRepository.updateById(userId, input);
  }
}

export const usersService = new UsersService();
