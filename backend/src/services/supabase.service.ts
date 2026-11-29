import { createClient, type AuthError, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabasePlaceholderConfig } from '../config/env';
import { AppError } from '../utils/errors';
import { resilientSupabaseFetch } from '../utils/supabase-fetch';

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

function isUpstreamFetchFailure(error: AuthError | null | undefined): boolean {
  if (!error) {
    return false;
  }
  if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
    return true;
  }
  return /fetch failed|connect timeout|timed out|econnreset|enotfound|eai_again/i.test(
    error.message,
  );
}

export class SupabaseService {
  private readonly publicClient: SupabaseClient;
  private readonly adminClient: SupabaseClient;

  constructor() {
    this.publicClient = createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: resilientSupabaseFetch,
      },
    });

    this.adminClient = createClient(env.SUPABASE_URL, env.SUPABASE_SECRET_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: resilientSupabaseFetch,
      },
    });
  }

  private createEphemeralClient(): SupabaseClient {
    this.ensureConfigured();
    return createClient(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        fetch: resilientSupabaseFetch,
      },
    });
  }

  private ensureConfigured(): void {
    if (env.NODE_ENV !== 'test' && isSupabasePlaceholderConfig) {
      throw new AppError(
        503,
        'CONFIG_ERROR',
        'Supabase credentials in backend/.env are still set to template placeholders. Replace SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY, and DATABASE_URL with your real Supabase project values.',
      );
    }
  }

  async registerUser(params: {
    email: string;
    password: string;
    displayName?: string;
  }): Promise<AuthResult> {
    this.ensureConfigured();

    // In local development (or when SUPABASE_AUTO_CONFIRM_SIGNUP=true), create a confirmed
    // Supabase Auth user via the server-only secret key and immediately issue a real JWT session.
    // This avoids getting blocked by Supabase's 2/hr org-only default development SMTP limiter.
    if (env.SUPABASE_AUTO_CONFIRM_SIGNUP) {
      const { data: created, error: createError } =
        await this.adminClient.auth.admin.createUser({
          email: params.email,
          password: params.password,
          email_confirm: true,
          user_metadata: params.displayName
            ? { display_name: params.displayName }
            : undefined,
        });

      if (createError) {
        if (isUpstreamFetchFailure(createError)) {
          throw new AppError(
            503,
            'SERVICE_UNAVAILABLE',
            'Unable to reach Supabase Auth right now. Please check your internet connection and try again.',
          );
        }
        if (/already been registered|already exists/i.test(createError.message)) {
          throw new AppError(
            409,
            'CONFLICT',
            'An account with this email already exists. Please sign in instead.',
          );
        }
        throw new AppError(
          createError.status && createError.status >= 400 && createError.status < 500
            ? createError.status
            : 400,
          'AUTH_FAILED',
          createError.message || 'Unable to register user account',
        );
      }

      if (!created.user || !created.user.email) {
        throw new AppError(400, 'AUTH_FAILED', 'Unable to register user account');
      }

      return this.loginUser({
        email: params.email,
        password: params.password,
      });
    }

    const client = this.createEphemeralClient();
    const { data, error } = await client.auth.signUp({
      email: params.email,
      password: params.password,
      options: params.displayName
        ? { data: { display_name: params.displayName } }
        : undefined,
    });

    if (isUpstreamFetchFailure(error)) {
      throw new AppError(
        503,
        'SERVICE_UNAVAILABLE',
        'Unable to reach Supabase Auth right now. Please check your internet connection and try again.',
      );
    }

    if (error || !data.user || !data.user.email) {
      if (error && /already registered|already exists/i.test(error.message)) {
        throw new AppError(
          409,
          'CONFLICT',
          'An account with this email already exists. Please sign in instead.',
        );
      }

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

    if (isUpstreamFetchFailure(error)) {
      throw new AppError(
        503,
        'SERVICE_UNAVAILABLE',
        'Unable to reach Supabase Auth right now. Please check your internet connection and try again.',
      );
    }

    if (error && /email not confirmed/i.test(error.message)) {
      throw new AppError(
        403,
        'EMAIL_NOT_CONFIRMED',
        'Please confirm your email address from your inbox before signing in.',
      );
    }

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

    if (isUpstreamFetchFailure(error)) {
      throw new AppError(
        503,
        'SERVICE_UNAVAILABLE',
        'Unable to reach Supabase Auth right now. Please try again in a moment.',
      );
    }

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

    if (isUpstreamFetchFailure(error)) {
      throw new AppError(
        503,
        'SERVICE_UNAVAILABLE',
        'Unable to verify session with Supabase Auth right now. Please retry.',
      );
    }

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
