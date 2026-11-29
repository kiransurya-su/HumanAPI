import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';
import {
  generateScopedApiToken,
  hashApiToken,
  isWellFormedHapiToken,
} from '../src/utils/token-crypto';

describe('Phase 4 — Scoped SHA-256 Tokens, Plane B Auth, JSONB Query Engine & Injection Defense', () => {
  const ownerA = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email: 'owner-a@humanapi.dev',
    displayName: 'Owner A',
    avatarUrl: null,
    createdAt: new Date('2026-11-29T00:00:00.000Z'),
    updatedAt: new Date('2026-11-29T00:00:00.000Z'),
  };

  const collectionId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const endpointId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const tokenId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  const collectionFields = [
    { key: 'title', type: 'string', required: true },
    { key: 'author', type: 'string', required: true },
    { key: 'rating', type: 'number', required: false },
    { key: 'finished', type: 'boolean', required: true },
    { key: 'completedAt', type: 'date', required: false },
    { key: 'privateNotes', type: 'string', required: false },
  ];

  const generated = generateScopedApiToken();

  function buildPlaneBTokenRecord(overrides?: {
    revokedAt?: Date | null;
    expiresAt?: Date | null;
    isActive?: boolean;
    slug?: string;
    collection?: { id: string; name: string; fields: typeof collectionFields } | null;
  }) {
    return {
      id: tokenId,
      userId: ownerA.id,
      endpointId,
      name: 'Portfolio Consumer',
      tokenHash: generated.tokenHash,
      prefix: generated.prefix,
      expiresAt: overrides?.expiresAt !== undefined ? overrides.expiresAt : null,
      revokedAt: overrides?.revokedAt !== undefined ? overrides.revokedAt : null,
      lastUsedAt: null,
      createdAt: new Date('2026-11-29T08:00:00.000Z'),
      endpoint: {
        id: endpointId,
        userId: ownerA.id,
        collectionId,
        name: 'Public Reading List',
        slug: overrides?.slug ?? 'reading-list',
        method: 'GET',
        selectedFields: ['title', 'author', 'rating', 'finished', 'completedAt'],
        allowedFilters: [
          { field: 'finished', operators: ['eq', 'neq'] },
          { field: 'rating', operators: ['eq', 'gt', 'gte', 'lt', 'lte'] },
          { field: 'author', operators: ['eq', 'contains'] },
          { field: 'completedAt', operators: ['gte', 'lte'] },
        ],
        sort: { field: 'rating', direction: 'desc' },
        isActive: overrides?.isActive ?? true,
        createdAt: new Date('2026-11-29T08:00:00.000Z'),
        updatedAt: new Date('2026-11-29T08:00:00.000Z'),
        collection:
          overrides?.collection !== undefined
            ? overrides.collection
            : {
                id: collectionId,
                name: 'Reading List',
                fields: collectionFields,
              },
      },
    };
  }

  function authenticatePlaneAOwner() {
    jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
      id: ownerA.id,
      email: ownerA.email,
      displayName: ownerA.displayName,
    });
    jest.spyOn(prisma.user, 'upsert').mockResolvedValue(ownerA);
  }

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('Cryptographic Token Generation & Plane A Token Management', () => {
    it('mints 256-bit hapi_ tokens, stores SHA-256 hash only, and reveals plaintext once', async () => {
      expect(isWellFormedHapiToken(generated.rawToken)).toBe(true);
      expect(generated.tokenHash).toHaveLength(64);
      expect(hashApiToken(generated.rawToken)).toBe(generated.tokenHash);

      authenticatePlaneAOwner();
      jest.spyOn(prisma.customEndpoint, 'findFirst').mockResolvedValue({
        id: endpointId,
        name: 'Public Reading List',
        slug: 'reading-list',
        isActive: true,
      } as never);

      const createSpy = jest
        .spyOn(prisma.apiToken, 'create')
        .mockImplementation((async (args: { data: Record<string, unknown> }) => ({
          id: tokenId,
          userId: args.data['userId'],
          endpointId: args.data['endpointId'],
          name: args.data['name'],
          prefix: args.data['prefix'],
          tokenHash: args.data['tokenHash'],
          expiresAt: args.data['expiresAt'],
          revokedAt: null,
          lastUsedAt: null,
          createdAt: new Date('2026-11-29T09:00:00.000Z'),
          endpoint: {
            id: endpointId,
            name: 'Public Reading List',
            slug: 'reading-list',
            isActive: true,
          },
        })) as never);

      const res = await request(app)
        .post(`/api/v1/endpoints/${endpointId}/tokens`)
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({ name: 'Next.js Portfolio', expiresInDays: 90 });

      expect(res.status).toBe(201);
      const rawToken: string = res.body.data.rawToken;
      expect(isWellFormedHapiToken(rawToken)).toBe(true);
      expect(res.body.data.token.status).toBe('active');
      expect(res.body.data.token.tokenHash).toBeUndefined();

      // Persisted hash equals SHA-256(rawToken), never plaintext
      const persistedData = createSpy.mock.calls[0]?.[0]?.data;
      expect(persistedData?.tokenHash).toBe(hashApiToken(rawToken));
      expect(persistedData?.tokenHash).not.toBe(rawToken);
    });

    it('revokes tokens via DELETE /api/v1/tokens/:id and blocks cross-tenant token access', async () => {
      authenticatePlaneAOwner();
      jest
        .spyOn(prisma.apiToken, 'findFirst')
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: tokenId,
          userId: ownerA.id,
          endpointId,
          name: 'Portfolio Consumer',
          prefix: generated.prefix,
          tokenHash: generated.tokenHash,
          expiresAt: null,
          revokedAt: null,
          lastUsedAt: null,
          createdAt: new Date(),
          endpoint: {
            id: endpointId,
            name: 'Public Reading List',
            slug: 'reading-list',
            isActive: true,
          },
        } as never);

      jest.spyOn(prisma.apiToken, 'update').mockResolvedValue({
        id: tokenId,
        userId: ownerA.id,
        endpointId,
        name: 'Portfolio Consumer',
        prefix: generated.prefix,
        tokenHash: generated.tokenHash,
        expiresAt: null,
        revokedAt: new Date(),
        lastUsedAt: null,
        createdAt: new Date(),
        endpoint: {
          id: endpointId,
          name: 'Public Reading List',
          slug: 'reading-list',
          isActive: true,
        },
      } as never);

      const foreignAttempt = await request(app)
        .delete(`/api/v1/tokens/${tokenId}`)
        .set('Authorization', 'Bearer valid-owner-jwt');
      expect(foreignAttempt.status).toBe(404);

      const revokeRes = await request(app)
        .delete(`/api/v1/tokens/${tokenId}`)
        .set('Authorization', 'Bearer valid-owner-jwt');
      expect(revokeRes.status).toBe(200);
      expect(revokeRes.body.data.revoked).toBe(true);
      expect(revokeRes.body.data.token.status).toBe('revoked');
    });
  });

  describe('Plane B Token Verification & Distinct Error Codes on GET /v1/data/:slug', () => {
    it('rejects missing tokens, URL query tokens, and Plane A JWTs with INVALID_TOKEN', async () => {
      const missingRes = await request(app).get('/v1/data/reading-list');
      expect(missingRes.status).toBe(401);
      expect(missingRes.body.error.code).toBe('INVALID_TOKEN');

      const urlTokenRes = await request(app).get(
        `/v1/data/reading-list?token=${generated.rawToken}`,
      );
      expect(urlTokenRes.status).toBe(401);
      expect(urlTokenRes.body.error.code).toBe('INVALID_TOKEN');

      const jwtOnPlaneBRes = await request(app)
        .get('/v1/data/reading-list')
        .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig');
      expect(jwtOnPlaneBRes.status).toBe(401);
      expect(jwtOnPlaneBRes.body.error.code).toBe('INVALID_TOKEN');
    });

    it('returns REVOKED_TOKEN, EXPIRED_TOKEN, ENDPOINT_DISABLED, and COLLECTION_NOT_FOUND accurately', async () => {
      jest.spyOn(prisma.apiRequestLog, 'create').mockResolvedValue({} as never);

      // 1. Revoked token
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValueOnce(
          buildPlaneBTokenRecord({ revokedAt: new Date('2026-11-29T01:00:00.000Z') }) as never,
        );
      const revokedRes = await request(app)
        .get('/v1/data/reading-list')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(revokedRes.status).toBe(401);
      expect(revokedRes.body.error.code).toBe('REVOKED_TOKEN');

      // 2. Expired token
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValueOnce(
          buildPlaneBTokenRecord({ expiresAt: new Date('2020-01-01T00:00:00.000Z') }) as never,
        );
      const expiredRes = await request(app)
        .get('/v1/data/reading-list')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(expiredRes.status).toBe(401);
      expect(expiredRes.body.error.code).toBe('EXPIRED_TOKEN');

      // 3. Cross-endpoint slug mismatch
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValueOnce(buildPlaneBTokenRecord({ slug: 'reading-list' }) as never);
      const wrongSlugRes = await request(app)
        .get('/v1/data/other-endpoint')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(wrongSlugRes.status).toBe(403);
      expect(wrongSlugRes.body.error.code).toBe('INVALID_TOKEN');

      // 4. Disabled endpoint
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValueOnce(buildPlaneBTokenRecord({ isActive: false }) as never);
      const disabledRes = await request(app)
        .get('/v1/data/reading-list')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(disabledRes.status).toBe(403);
      expect(disabledRes.body.error.code).toBe('ENDPOINT_DISABLED');

      // 5. Missing collection
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValueOnce(buildPlaneBTokenRecord({ collection: null }) as never);
      const missingColRes = await request(app)
        .get('/v1/data/reading-list')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(missingColRes.status).toBe(404);
      expect(missingColRes.body.error.code).toBe('COLLECTION_NOT_FOUND');
    });
  });

  describe('Parameterized JSONB Query Engine, Whitelisting & SQL Injection Defense', () => {
    beforeEach(() => {
      jest
        .spyOn(prisma.apiToken, 'findUnique')
        .mockResolvedValue(buildPlaneBTokenRecord() as never);
      jest.spyOn(prisma.apiRequestLog, 'create').mockResolvedValue({} as never);
      jest.spyOn(prisma.apiToken, 'updateMany').mockResolvedValue({ count: 1 });
    });

    it('blocks unauthorized private fields in projection, sort, and filters', async () => {
      const badFields = await request(app)
        .get('/v1/data/reading-list?fields=title,privateNotes')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(badFields.status).toBe(403);
      expect(badFields.body.error.code).toBe('UNAUTHORIZED_FIELD');

      const badSort = await request(app)
        .get('/v1/data/reading-list?sort=privateNotes:asc')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(badSort.status).toBe(403);
      expect(badSort.body.error.code).toBe('UNAUTHORIZED_FIELD');

      const privateFilter = await request(app)
        .get('/v1/data/reading-list?privateNotes[eq]=diary')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(privateFilter.status).toBe(403);
      expect(privateFilter.body.error.code).toBe('UNAUTHORIZED_FIELD');
    });

    it('blocks SQL/JSON injection payloads, unwhitelisted operators, and limit > 100', async () => {
      const queryRawSpy = jest.spyOn(prisma, '$queryRaw');

      const sqlKeyInjection = await request(app)
        .get(
          `/v1/data/reading-list?${encodeURIComponent("title' OR 1=1--")}[eq]=hack`,
        )
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(sqlKeyInjection.status).toBe(400);
      expect(sqlKeyInjection.body.error.code).toBe('INVALID_FILTER');

      const sqlNumInjection = await request(app)
        .get(
          `/v1/data/reading-list?rating[gte]=${encodeURIComponent('4.5 OR 1=1')}`,
        )
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(sqlNumInjection.status).toBe(400);
      expect(sqlNumInjection.body.error.code).toBe('INVALID_FILTER');

      const disallowedOp = await request(app)
        .get('/v1/data/reading-list?author[gt]=A')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(disallowedOp.status).toBe(400);
      expect(disallowedOp.body.error.code).toBe('INVALID_FILTER');

      const excessiveLimit = await request(app)
        .get('/v1/data/reading-list?limit=500')
        .set('Authorization', `Bearer ${generated.rawToken}`);
      expect(excessiveLimit.status).toBe(400);
      expect(excessiveLimit.body.error.code).toBe('VALIDATION_ERROR');

      // None of the rejected payloads ever reached PostgreSQL!
      expect(queryRawSpy).not.toHaveBeenCalled();
    });

    it('executes parameterized JSONB query, projects only requested fields, logs telemetry, and allows public GET CORS', async () => {
      const queryRawSpy = jest
        .spyOn(prisma, '$queryRaw')
        .mockResolvedValueOnce([
          {
            id: '10000000-0000-4000-8000-000000000001',
            data: {
              title: 'Designing Data-Intensive Applications',
              author: 'Martin Kleppmann',
              rating: 5,
              finished: true,
              completedAt: '2026-09-14',
              privateNotes: 'NEVER EXPOSE THIS',
            },
          },
        ] as never)
        .mockResolvedValueOnce([{ total: 1 }] as never);

      const logSpy = jest.spyOn(prisma.apiRequestLog, 'create');

      const res = await request(app)
        .get(
          '/v1/data/reading-list?rating[gte]=4.5&finished[eq]=true&author[contains]=Kleppmann&fields=title,rating&sort=-rating&page=1&limit=10',
        )
        .set('Origin', 'https://portfolio.example.com')
        .set('Authorization', `Bearer ${generated.rawToken}`);

      expect(res.status).toBe(200);
      expect(res.headers['access-control-allow-origin']).toBe('*');
      expect(res.body).toEqual({
        data: [
          {
            title: 'Designing Data-Intensive Applications',
            rating: 5,
          },
        ],
        meta: {
          total: 1,
          page: 1,
          limit: 10,
          totalPages: 1,
        },
      });
      expect(res.body.data[0].privateNotes).toBeUndefined();
      expect(res.body.data[0].author).toBeUndefined();
      expect(queryRawSpy).toHaveBeenCalledTimes(2);
      expect(logSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: ownerA.id,
            endpointId,
            tokenId,
            status: 200,
            errorCode: null,
          }),
        }),
      );
    });
  });
});
