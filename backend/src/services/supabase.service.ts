import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabasePlaceholderConfig } from '../config/env';
import { AppError } from '../utils/errors';

export interface VerifiedAuthUser {
  id: string;
  email: string;
  displayName: string | null;
}

export interface AuthSessionTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number | null;
}

export interface AuthResult {
  user: VerifiedAuthUser;
  session: AuthSessionTokens | null;
  emailConfirmationRequired: boolean;
}

export class SupabaseService {
  private readonly publicClient: SupabaseClient;
  private readonly adminClient: SupabaseClient;

  constructor() {
    this.publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

    this.adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  private createEphemeralClient(): SupabaseClient {
    this.ensureConfigured();
    return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });
  }

  private ensureConfigured(): void {
    if (env.NODE_ENV !== 'test' && isSupabasePlaceholderConfig) {
      throw new AppError(
        503,
        'CONFIG_ERROR',
        'Supabase credentials in backend/.env are still set to template placeholders. Replace SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, and DATABASE_URL with your real Supabase project values.',
      );
    }
  }

  async registerUser(params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<AuthResult> {
    const client = this.createEphemeralClient();
    const { data, error } = await client.auth.signUp({
      email: params.email,
      password: params.password,
      options: params.displayName
        ? { data: { display_name: params.displayName } }
        : undefined,
    });

    if (error || !data.user || !data.user.email) {
      throw new AppError(
        error?.status && error.status >= 400 && error.status < 500 ? error.status : 400,
        'AUTH_FAILED',
        error?.message ?? 'Unable to register user account',
      );
    }

    const displayName =
      typeof data.user.user_metadata?.['display_name'] === 'string'
        ? data.user.user_metadata['display_name']
        : params.displayName ?? null;

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        displayName,
      },
      session: data.session
        ? {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresAt: data.session.expires_at ?? null,
          }
        : null,
      emailConfirmationRequired: !data.session,
    };
  }

  async loginUser(params: { email: string; password: string }): Promise<AuthResult> {
    const client = this.createEphemeralClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: params.email,
      password: params.password,
    });

    if (error || !data.user || !data.user.email || !data.session) {
      throw new AppError(401, 'AUTH_FAILED', 'Invalid email or password');
    }

    const displayName =
      typeof data.user.user_metadata?.['display_name'] === 'string'
        ? data.user.user_metadata['display_name']
        : null;

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        displayName,
      },
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ?? null,
      },
      emailConfirmationRequired: false,
    };
  }

  async refreshUserSession(refreshToken: string): Promise<AuthResult> {
    const client = this.createEphemeralClient();
    const { data, error } = await client.auth.refreshSession({
      refresh_token: refreshToken,
    });

    if (error || !data.user || !data.user.email || !data.session) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session expired or invalid refresh token');
    }

    const displayName =
      typeof data.user.user_metadata?.['display_name'] === 'string'
        ? data.user.user_metadata['display_name']
        : null;

    return {
      user: {
        id: data.user.id,
        email: data.user.email,
        displayName,
      },
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at ?? null,
      },
      emailConfirmationRequired: false,
    };
  }

  async logoutUser(accessToken: string): Promise<void> {
    const { error } = await this.adminClient.auth.admin.signOut(accessToken, 'local');
    if (error) {
      // If token is already expired/revoked, treat logout as idempotent
      return;
    }
  }

  /**
   * Plane A verification: validates Supabase JWT with Supabase Auth server.
   * Authorization strictly uses `user.id` (UUID), never `user_metadata`.
   */
  async verifyAccessToken(accessToken: string): Promise<VerifiedAuthUser> {
    this.ensureConfigured();
    const { data, error } = await this.publicClient.auth.getUser(accessToken);

    if (error || !data.user || !data.user.email) {
      throw new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token');
    }

    const displayName =
      typeof data.user.user_metadata?.['display_name'] === 'string'
        ? data.user.user_metadata['display_name']
        : null;

    return {
      id: data.user.id,
      email: data.user.email,
      displayName,
    };
  }
}

export const supabaseService = new SupabaseService();
