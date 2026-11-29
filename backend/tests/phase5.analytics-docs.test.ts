import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';

describe('Phase 5 — OpenAPI / Swagger Docs & Detailed Usage Analytics', () => {
  const ownerA = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email: 'owner-a@humanapi.dev',
    displayName: 'Owner A',
    avatarUrl: null,
    createdAt: new Date('2026-11-29T00:00:00.000Z'),
    updatedAt: new Date('2026-11-29T00:00:00.000Z'),
  };

  const endpointId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('GET /api/docs.json & GET /api/docs/', () => {
    it('serves valid OpenAPI 3.0.3 JSON specification documenting Plane A & Plane B security', async () => {
      const res = await request(app).get('/api/docs.json');

      expect(res.status).toBe(200);
      expect(res.body.openapi).toBe('3.0.3');
      expect(res.body.components.securitySchemes).toHaveProperty('SupabaseOwnerJwt');
      expect(res.body.components.securitySchemes).toHaveProperty('ScopedHapiToken');
      expect(res.body.paths).toHaveProperty('/v1/data/{slug}');
      expect(res.body.paths).toHaveProperty('/api/v1/endpoints');
      expect(res.body.paths).toHaveProperty('/api/v1/analytics/usage');
    });

    it('serves interactive Swagger UI HTML at /api/docs/', async () => {
      const res = await request(app).get('/api/docs/');

      expect(res.status).toBe(200);
      expect(res.headers['content-type']).toMatch(/text\/html/);
      expect(res.text).toContain('HumanAPI · OpenAPI Reference');
    });
  });

  describe('GET /api/v1/analytics/usage', () => {
    it('rejects unauthenticated and Plane B hapi_ token access', async () => {
      const unauth = await request(app).get('/api/v1/analytics/usage');
      expect(unauth.status).toBe(401);

      const hapi = await request(app)
        .get('/api/v1/analytics/usage')
        .set('Authorization', 'Bearer hapi_12345678_secret');
      expect(hapi.status).toBe(401);
    });

    it('computes tenant-isolated totals, p95 latency, top endpoints, and error breakdown', async () => {
      jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
        id: ownerA.id,
        email: ownerA.email,
        displayName: ownerA.displayName,
      });
      jest.spyOn(prisma.user, 'upsert').mockResolvedValue(ownerA);

      const now = new Date();
      const logSpy = jest.spyOn(prisma.apiRequestLog, 'findMany').mockResolvedValue([
        {
          id: '10000000-0000-4000-8000-000000000001',
          userId: ownerA.id,
          endpointId,
          tokenId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          status: 200,
          latencyMs: 12,
          errorCode: null,
          createdAt: now,
          endpoint: {
            id: endpointId,
            name: 'Public Reading List',
            slug: 'reading-list',
            isActive: true,
          },
          token: { prefix: 'hapi_9a82f1b4' },
        },
        {
          id: '10000000-0000-4000-8000-000000000002',
          userId: ownerA.id,
          endpointId,
          tokenId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          status: 200,
          latencyMs: 28,
          errorCode: null,
          createdAt: now,
          endpoint: {
            id: endpointId,
            name: 'Public Reading List',
            slug: 'reading-list',
            isActive: true,
          },
          token: { prefix: 'hapi_9a82f1b4' },
        },
        {
          id: '10000000-0000-4000-8000-000000000003',
          userId: ownerA.id,
          endpointId,
          tokenId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          status: 400,
          latencyMs: 50,
          errorCode: 'INVALID_FILTER',
          createdAt: now,
          endpoint: {
            id: endpointId,
            name: 'Public Reading List',
            slug: 'reading-list',
            isActive: true,
          },
          token: { prefix: 'hapi_9a82f1b4' },
        },
      ] as never);

      jest.spyOn(prisma.customEndpoint, 'findMany').mockResolvedValue([
        {
          id: endpointId,
          name: 'Public Reading List',
          slug: 'reading-list',
          isActive: true,
        },
      ] as never);

      const res = await request(app)
        .get(`/api/v1/analytics/usage?days=14&endpointId=${endpointId}`)
        .set('Authorization', 'Bearer valid-owner-jwt');

      expect(res.status).toBe(200);
      expect(logSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            userId: ownerA.id,
            endpointId,
          }),
        }),
      );

      const data = res.body.data;
      expect(data.totals).toEqual({
        totalRequests: 3,
        successCount: 2,
        clientErrorCount: 1,
        serverErrorCount: 0,
        successRatePct: 66.7,
        avgLatencyMs: 30,
        p95LatencyMs: 50,
      });
      expect(data.errorBreakdown).toEqual([
        { errorCode: 'INVALID_FILTER', count: 1 },
      ]);
      expect(data.topEndpoints[0]).toMatchObject({
        endpointId,
        slug: 'reading-list',
        requestsCount: 3,
        errorCount: 1,
      });
      expect(data.recentLogs[0].tokenPrefix).toBe('hapi_9a82f1b4');
      expect(data.recentLogs[0].tokenHash).toBeUndefined();
    });
  });
});
