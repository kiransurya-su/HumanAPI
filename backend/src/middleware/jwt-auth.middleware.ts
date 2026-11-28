import type { NextFunction, Request, Response } from 'express';
import { supabaseService, type VerifiedAuthUser } from '../services/supabase.service';
import { usersService } from '../modules/users/users.service';
import { AppError } from '../utils/errors';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      authUser?: VerifiedAuthUser;
      accessToken?: string;
    }
  }
}

/**
 * Plane A Auth Middleware (/api/v1/*):
 * Strictly verifies Supabase JWTs. Scoped data API tokens (`hapi_*`) are rejected here.
 */
export async function requireSupabaseJwt(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Missing or malformed Bearer token');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new AppError(401, 'UNAUTHORIZED', 'Empty Bearer token');
    }

    // Plane separation: reject Plane B scoped API tokens on Management API routes
    if (token.startsWith('hapi_')) {
      throw new AppError(
        401,
        'UNAUTHORIZED',
        'Scoped API tokens cannot be used on Management API endpoints',
      );
    }

    const verifiedUser = await supabaseService.verifyAccessToken(token);
    await usersService.syncAuthenticatedUser(verifiedUser);

    req.authUser = verifiedUser;
    req.accessToken = token;
    next();
  } catch (err) {
    next(err);
  }
}
