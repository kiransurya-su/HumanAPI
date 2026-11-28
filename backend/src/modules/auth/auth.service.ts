import { supabaseService } from '../../services/supabase.service';
import { authRepository } from './auth.repository';
import type { LoginInput, RefreshTokenInput, RegisterInput } from './auth.schemas';

export class AuthService {
  async register(input: RegisterInput) {
    const authResult = await supabaseService.registerUser(input);
    const profile = await authRepository.syncUserRecord({
      userId: authResult.user.id,
      email: authResult.user.email,
      displayName: authResult.user.displayName,
    });

    return {
      user: {
        id: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        createdAt: profile.createdAt,
      },
      session: authResult.session,
      emailConfirmationRequired: authResult.emailConfirmationRequired,
    };
  }

  async login(input: LoginInput) {
    const authResult = await supabaseService.loginUser(input);
    const profile = await authRepository.syncUserRecord({
      userId: authResult.user.id,
      email: authResult.user.email,
      displayName: authResult.user.displayName,
    });

    return {
      user: {
        id: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        createdAt: profile.createdAt,
      },
      session: authResult.session,
    };
  }

  async refresh(input: RefreshTokenInput) {
    const authResult = await supabaseService.refreshUserSession(input.refreshToken);
    const profile = await authRepository.syncUserRecord({
      userId: authResult.user.id,
      email: authResult.user.email,
      displayName: authResult.user.displayName,
    });

    return {
      user: {
        id: profile.id,
        email: profile.email,
        displayName: profile.displayName,
        createdAt: profile.createdAt,
      },
      session: authResult.session,
    };
  }

  async logout(accessToken: string): Promise<void> {
    await supabaseService.logoutUser(accessToken);
  }
}

export const authService = new AuthService();
