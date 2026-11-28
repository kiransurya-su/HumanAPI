import pino from 'pino';
import request from 'supertest';
import { app } from '../src/app';
import { REDACTED_PATHS } from '../src/config/logger';
import { prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';
import { AppError } from '../src/utils/errors';

describe('Phase 1 — Auth Plane A, Security Boundaries & Dashboard Summary', () => {
  const mockUser = {
    id: '11111111-1111-4111-8111-111111111111',
    email: 'ada@humanapi.dev',
    displayName: 'Ada Lovelace',
    avatarUrl: null,
    createdAt: new Date('2026-11-28T00:00:00.000Z'),
    updatedAt: new Date('2026-11-28T00:00:00.000Z'),
  };

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /health', () => {
    it('returns 200 OK and sets Helmet security headers', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('rejects disallowed browser Origins via strict CORS', async () => {
      const res = await request(app)
        .get('/health')
        .set('Origin', 'https://malicious.example.com');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('POST /auth/register & POST /auth/login', () => {
    it('validates registration payload with Zod', async () => {
      const res = await request(app).post('/auth/register').send({
        email: 'not-an-email',
        password: 'short',
      });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'email' }),
          expect.objectContaining({ path: 'password' }),
        ]),
      );
    });

    it('registers user via Supabase Auth and syncs user record', async () => {
      jest.spyOn(supabaseService, 'registerUser').mockResolvedValue({
        user: {
          id: mockUser.id,
          email: mockUser.email,
          displayName: mockUser.displayName,
        },
        session: {
          accessToken: 'sb-jwt-access-token',
          refreshToken: 'sb-jwt-refresh-token',
          expiresAt: 1900000000,
        },
        emailConfirmationRequired: false,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(mockUser);

      const res = await request(app).post('/api/v1/auth/register').send({
        email: 'Ada@HumanAPI.dev',
        password: 'StrongPassword123!',
        displayName: 'Ada Lovelace',
      });

      expect(res.status).toBe(201);
      expect(res.body.data.user.email).toBe('ada@humanapi.dev');
      expect(res.body.data.session.accessToken).toBe('sb-jwt-access-token');
    });

    it('logs in user at /auth/login and returns session', async () => {
      jest.spyOn(supabaseService, 'loginUser').mockResolvedValue({
        user: {
          id: mockUser.id,
          email: mockUser.email,
          displayName: mockUser.displayName,
        },
        session: {
          accessToken: 'sb-jwt-access-token',
          refreshToken: 'sb-jwt-refresh-token',
          expiresAt: 1900000000,
        },
        emailConfirmationRequired: false,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(mockUser);

      const res = await request(app).post('/auth/login').send({
        email: 'ada@humanapi.dev',
        password: 'StrongPassword123!',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe(mockUser.id);
      expect(res.body.data.session.accessToken).toBe('sb-jwt-access-token');
    });
  });

  describe('Plane A JWT Auth Separation & Dashboard Summary', () => {
    it('rejects unauthenticated access to /api/v1/analytics/summary', async () => {
      const res = await request(app).get('/api/v1/analytics/summary');
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('explicitly blocks Plane B scoped hapi_ tokens on Plane A management routes', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/summary')
        .set('Authorization', 'Bearer hapi_pub123_supersecretvalue');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/Scoped API tokens cannot be used/i);
    });

    it('rejects invalid Supabase JWTs', async () => {
      jest
        .spyOn(supabaseService, 'verifyAccessToken')
        .mockRejectedValue(new AppError(401, 'UNAUTHORIZED', 'Invalid or expired authentication token'));

      const res = await request(app)
        .get('/api/v1/analytics/summary')
        .set('Authorization', 'Bearer forged-jwt');

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns user-scoped dashboard summary when authenticated with valid Supabase JWT', async () => {
      jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        displayName: mockUser.displayName,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(mockUser);
      const collectionCountSpy = jest
        .spyOn(prisma.collection, 'count')
        .mockResolvedValue(2);
      jest.spyOn(prisma.dataRecord, 'count').mockResolvedValue(5);
      jest.spyOn(prisma.customEndpoint, 'count').mockResolvedValue(1);
      jest.spyOn(prisma.apiRequestLog, 'count').mockResolvedValue(12);
      jest.spyOn(prisma.apiRequestLog, 'findMany').mockResolvedValue([]);

      const res = await request(app)
        .get('/api/v1/analytics/summary?days=14')
        .set('Authorization', 'Bearer valid-supabase-jwt');

      expect(res.status).toBe(200);
      expect(collectionCountSpy).toHaveBeenCalledWith({
        where: { userId: mockUser.id },
      });
      expect(res.body.data).toEqual({
        collectionsCount: 2,
        recordsCount: 5,
        activeEndpointsCount: 1,
        totalRequestsCount: 12,
        windowDays: 14,
        recentActivity: [],
      });
    });

    it('logs out authenticated user at POST /auth/logout', async () => {
      jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
        id: mockUser.id,
        email: mockUser.email,
        displayName: mockUser.displayName,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(mockUser);
      const logoutSpy = jest.spyOn(supabaseService, 'logoutUser').mockResolvedValue();

      const res = await request(app)
        .post('/auth/logout')
        .set('Authorization', 'Bearer valid-supabase-jwt');

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ loggedOut: true });
      expect(logoutSpy).toHaveBeenCalledWith('valid-supabase-jwt');
    });
  });

  describe('Pino Log Redaction', () => {
    it('redacts Authorization headers, tokens, and passwords in structured logs', () => {
      const chunks: string[] = [];
      const testLogger = pino(
        {
          redact: {
            paths: REDACTED_PATHS,
            censor: '[REDACTED]',
          },
        },
        {
          write(msg) {
            chunks.push(msg);
          },
        },
      );

      testLogger.info({
        req: {
          headers: {
            authorization: 'Bearer hapi_secret_123456789',
            'x-api-key': 'hapi_secret_123456789',
          },
        },
        accessToken: 'sb-jwt-secret',
        password: 'PlainTextPassword!',
      });

      const output = chunks.join('');
      expect(output).not.toContain('hapi_secret_123456789');
      expect(output).not.toContain('sb-jwt-secret');
      expect(output).not.toContain('PlainTextPassword!');
      expect(output).toContain('[REDACTED]');
    });
  });
});
