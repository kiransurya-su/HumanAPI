import fs from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { app } from '../src/app';
import { env } from '../src/config/env';
import { prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';
import { generateScopedApiToken } from '../src/utils/token-crypto';

function collectSourceFiles(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const results: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectSourceFiles(full));
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      results.push(full);
    }
  }
  return results;
}

describe('Phase 6 — Adversarial Security, Cross-Tenant IDOR, Production Hardening & Client Boundary Audit', () => {
  const userAId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const userB = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    email: 'intruder-b@humanapi.dev',
    displayName: 'Intruder B',
    avatarUrl: null,
    createdAt: new Date('2026-11-29T00:00:00.000Z'),
    updatedAt: new Date('2026-11-29T00:00:00.000Z'),
  };

  const userACollectionId = '11111111-1111-4111-8111-111111111111';
  const userARecordId = '22222222-2222-4222-8222-222222222222';
  const userAEndpointId = '33333333-3333-4333-8333-333333333333';
  const userATokenId = '44444444-4444-4444-8444-444444444444';

  const issuedToken = generateScopedApiToken();

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Bidirectional Plane A / Plane B Auth Isolation & Read-Only Enforcement', () => {
    it('blocks Plane B hapi_ tokens on every Plane A management router', async () => {
      const planeARoutes = [
        '/api/v1/users/me',
        '/api/v1/collections',
        '/api/v1/endpoints',
        '/api/v1/tokens',
        '/api/v1/analytics/summary',
        '/api/v1/analytics/usage',
      ];

      for (const route of planeARoutes) {
        const res = await request(app)
          .get(route)
          .set('Authorization', `Bearer ${issuedToken.rawToken}`);
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('enforces strictly read-only GET semantics on Plane B (/v1/data/:slug)', async () => {
      const postRes = await request(app)
        .post('/v1/data/reading-list')
        .set('Authorization', `Bearer ${issuedToken.rawToken}`)
        .send({ data: { title: 'Write attempt' } });
      expect(postRes.status).toBe(404);

      const patchRes = await request(app)
        .patch('/v1/data/reading-list')
        .set('Authorization', `Bearer ${issuedToken.rawToken}`)
        .send({ title: 'Mutate attempt' });
      expect(patchRes.status).toBe(404);

      const deleteRes = await request(app)
        .delete('/v1/data/reading-list')
        .set('Authorization', `Bearer ${issuedToken.rawToken}`);
      expect(deleteRes.status).toBe(404);
    });
  });

  describe('2. Cross-Tenant IDOR Isolation Across Collections, Records, Endpoints & Tokens', () => {
    beforeEach(() => {
      jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
        id: userB.id,
        email: userB.email,
        displayName: userB.displayName,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(userB);
    });

    it('prevents User B from reading, mutating, or deleting User A resources', async () => {
      const colFindSpy = jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(null);
      const recFindSpy = jest
        .spyOn(prisma.dataRecord, 'findFirst')
        .mockResolvedValue(null);
      const epFindSpy = jest
        .spyOn(prisma.customEndpoint, 'findFirst')
        .mockResolvedValue(null);
      const tokFindSpy = jest
        .spyOn(prisma.apiToken, 'findFirst')
        .mockResolvedValue(null);

      // Collection read by User B
      const colRes = await request(app)
        .get(`/api/v1/collections/${userACollectionId}`)
        .set('Authorization', 'Bearer user-b-jwt');
      expect(colRes.status).toBe(404);
      expect(colFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userACollectionId, userId: userB.id },
        }),
      );

      // Record update by User B
      const recRes = await request(app)
        .patch(`/api/v1/records/${userARecordId}`)
        .set('Authorization', 'Bearer user-b-jwt')
        .send({ data: { title: 'Tampered' } });
      expect(recRes.status).toBe(404);
      expect(recFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userARecordId, userId: userB.id },
        }),
      );

      // Endpoint preview & logs by User B
      const previewRes = await request(app)
        .get(`/api/v1/endpoints/${userAEndpointId}/preview`)
        .set('Authorization', 'Bearer user-b-jwt');
      expect(previewRes.status).toBe(404);

      const logsRes = await request(app)
        .get(`/api/v1/endpoints/${userAEndpointId}/logs`)
        .set('Authorization', 'Bearer user-b-jwt');
      expect(logsRes.status).toBe(404);
      expect(epFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userAEndpointId, userId: userB.id },
        }),
      );

      // Token regeneration by User B
      const rotateRes = await request(app)
        .post(`/api/v1/tokens/${userATokenId}/regenerate`)
        .set('Authorization', 'Bearer user-b-jwt');
      expect(rotateRes.status).toBe(404);
      expect(tokFindSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: userATokenId, userId: userB.id },
        }),
      );
    });
  });

  describe('3. SQL Injection, Prototype Pollution & ILIKE Wildcard Defense', () => {
    beforeEach(() => {
      jest.spyOn(prisma.apiToken, 'findUnique').mockResolvedValue({
        id: userATokenId,
        userId: userAId,
        endpointId: userAEndpointId,
        name: 'Consumer',
        tokenHash: issuedToken.tokenHash,
        prefix: issuedToken.prefix,
        expiresAt: null,
        revokedAt: null,
        lastUsedAt: null,
        createdAt: new Date(),
        endpoint: {
          id: userAEndpointId,
          userId: userAId,
          collectionId: userACollectionId,
          name: 'Reading List',
          slug: 'reading-list',
          method: 'GET',
          selectedFields: ['title', 'author', 'rating'],
          allowedFilters: [
            { field: 'author', operators: ['eq', 'contains'] },
            { field: 'rating', operators: ['eq', 'gte'] },
          ],
          sort: null,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          collection: {
            id: userACollectionId,
            name: 'Reading List',
            fields: [
              { key: 'title', type: 'string', required: true },
              { key: 'author', type: 'string', required: true },
              { key: 'rating', type: 'number', required: false },
            ],
          },
        },
      } as never);
      jest.spyOn(prisma.apiRequestLog, 'create').mockResolvedValue({} as never);
      jest.spyOn(prisma.apiToken, 'updateMany').mockResolvedValue({ count: 1 });
    });

    it('rejects prototype pollution, array/nested operator injection, and SQL UNION payloads', async () => {
      const querySpy = jest.spyOn(prisma, '$queryRaw');

      const attackUrls = [
        '/v1/data/reading-list?constructor[eq]=pollute',
        '/v1/data/reading-list?prototype[eq]=pollute',
        '/v1/data/reading-list?rating[gte][$gt]=0',
        '/v1/data/reading-list?rating[eq][]=1&rating[eq][]=2',
        `/v1/data/reading-list?rating[gte]=${encodeURIComponent('0 UNION SELECT token_hash FROM api_tokens--')}`,
        `/v1/data/reading-list?sort=${encodeURIComponent('rating; DROP TABLE users;--')}`,
      ];

      for (const url of attackUrls) {
        const res = await request(app)
          .get(url)
          .set('Authorization', `Bearer ${issuedToken.rawToken}`);
        expect([400, 403]).toContain(res.status);
      }

      expect(querySpy).not.toHaveBeenCalled();
    });

    it('escapes % and _ wildcards inside parameterized ILIKE contains queries', async () => {
      const querySpy = jest
        .spyOn(prisma, '$queryRaw')
        .mockResolvedValueOnce([] as never)
        .mockResolvedValueOnce([{ total: 0 }] as never);

      const res = await request(app)
        .get('/v1/data/reading-list?author[contains]=100%25_real')
        .set('Authorization', `Bearer ${issuedToken.rawToken}`);

      expect(res.status).toBe(200);
      const firstSqlArg = querySpy.mock.calls[0]?.[0] as { values?: unknown[] };
      expect(firstSqlArg.values).toContain('%100\\%\\_real%');
    });
  });

  describe('4. Production Hardening (HTTPS Enforcement, Malformed JSON & Mobile Secret Isolation)', () => {
    it('enforces HTTPS in production on API routes while allowing container /health probes', async () => {
      const originalNodeEnv = env.NODE_ENV;
      (env as { NODE_ENV: string }).NODE_ENV = 'production';

      try {
        // Container orchestrator probe over plain HTTP succeeds
        const healthRes = await request(app).get('/health');
        expect(healthRes.status).toBe(200);

        // Plain HTTP API request is blocked with 403 HTTPS_REQUIRED
        const plainApiRes = await request(app).get('/v1/data/reading-list');
        expect(plainApiRes.status).toBe(403);
        expect(plainApiRes.body.error.code).toBe('HTTPS_REQUIRED');

        // Proxied HTTPS request passes HTTPS middleware (reaches token auth -> 401)
        const httpsApiRes = await request(app)
          .get('/v1/data/reading-list')
          .set('X-Forwarded-Proto', 'https');
        expect(httpsApiRes.status).toBe(401);
        expect(httpsApiRes.body.error.code).toBe('INVALID_TOKEN');
      } finally {
        (env as { NODE_ENV: string }).NODE_ENV = originalNodeEnv;
      }
    });

    it('returns structured 400 VALIDATION_ERROR on malformed JSON bodies and sets Permissions-Policy', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .set('Content-Type', 'application/json')
        .send('{ "email": "broken-json" ');

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.headers['permissions-policy']).toContain('camera=()');
    });

    it('verifies zero backend secrets or Prisma imports exist anywhere in mobile/', () => {
      const mobileRoot = path.resolve(__dirname, '../../mobile');
      const files = [
        ...collectSourceFiles(path.join(mobileRoot, 'src')),
        ...collectSourceFiles(path.join(mobileRoot, 'app')),
      ];

      expect(files.length).toBeGreaterThan(10);

      const forbiddenTokens = [
        'SUPABASE_SECRET_KEY',
        'SUPABASE_SERVICE_ROLE_KEY',
        'DATABASE_URL',
        'DIRECT_URL',
        '@prisma/client',
      ];

      for (const filePath of files) {
        const content = fs.readFileSync(filePath, 'utf-8');
        for (const forbidden of forbiddenTokens) {
          expect(content).not.toContain(forbidden);
        }
      }
    });
  });
});
