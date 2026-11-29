import request from 'supertest';
import { app } from '../src/app';
import { Prisma, prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';

describe('Phase 3 — API Builder, Custom Endpoints, Live Preview & Request Logs', () => {
  const ownerA = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email: 'owner-a@humanapi.dev',
    displayName: 'Owner A',
    avatarUrl: null,
    createdAt: new Date('2026-11-29T00:00:00.000Z'),
    updatedAt: new Date('2026-11-29T00:00:00.000Z'),
  };

  const booksCollectionId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const readingEndpointId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

  const booksFields = [
    { key: 'title', type: 'string', required: true },
    { key: 'author', type: 'string', required: true },
    { key: 'rating', type: 'number', required: false },
    { key: 'finished', type: 'boolean', required: true },
    { key: 'privateNotes', type: 'string', required: false },
    { key: 'metadata', type: 'json', required: false },
  ];

  const mockEndpointWithRelations = {
    id: readingEndpointId,
    userId: ownerA.id,
    collectionId: booksCollectionId,
    name: 'Public Reading List',
    slug: 'reading-list',
    method: 'GET',
    selectedFields: ['title', 'author', 'rating', 'finished'],
    allowedFilters: [
      { field: 'finished', operators: ['eq'] },
      { field: 'rating', operators: ['gte', 'lte'] },
    ],
    sort: { field: 'rating', direction: 'desc' },
    isActive: true,
    createdAt: new Date('2026-11-29T08:00:00.000Z'),
    updatedAt: new Date('2026-11-29T08:00:00.000Z'),
    collection: {
      id: booksCollectionId,
      name: 'Reading List',
      fields: booksFields,
    },
    tokens: [
      {
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        revokedAt: null,
        expiresAt: null,
      },
    ],
    _count: {
      tokens: 1,
      requestLogs: 3,
    },
  };

  function authenticateOwnerA() {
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

  describe('Plane A Auth Separation on /api/v1/endpoints', () => {
    it('rejects unauthenticated requests and Plane B hapi_ tokens', async () => {
      const noAuth = await request(app).get('/api/v1/endpoints');
      expect(noAuth.status).toBe(401);

      const hapiAuth = await request(app)
        .get('/api/v1/endpoints')
        .set('Authorization', 'Bearer hapi_abc123_secretvalue');
      expect(hapiAuth.status).toBe(401);
      expect(hapiAuth.body.error.code).toBe('UNAUTHORIZED');
    });
  });

  describe('POST /api/v1/endpoints — Validation, Ownership & Schema Enforcement', () => {
    it('validates slug format and non-empty selectedFields via Zod', async () => {
      authenticateOwnerA();

      const res = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Bad Slug Endpoint',
          slug: 'Invalid Slug!!',
          selectedFields: [],
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces collection ownership isolation (blocks foreign collectionId)', async () => {
      authenticateOwnerA();
      const findColSpy = jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(null);

      const res = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Cross-Tenant Attempt',
          slug: 'stolen-books',
          selectedFields: ['title'],
          allowedFilters: [],
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('COLLECTION_NOT_FOUND');
      expect(findColSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: booksCollectionId, userId: ownerA.id },
        }),
      );
    });

    it('rejects selectedFields that do not exist in the collection schema', async () => {
      authenticateOwnerA();
      jest.spyOn(prisma.collection, 'findFirst').mockResolvedValue({
        id: booksCollectionId,
        name: 'Reading List',
        fields: booksFields,
      } as never);

      const res = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Invalid Field Projection',
          slug: 'bad-fields',
          selectedFields: ['title', 'ssnNumber'],
          allowedFilters: [],
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('UNAUTHORIZED_FIELD');
    });

    it('rejects incompatible filter operators for field types (e.g. gt on boolean)', async () => {
      authenticateOwnerA();
      jest.spyOn(prisma.collection, 'findFirst').mockResolvedValue({
        id: booksCollectionId,
        name: 'Reading List',
        fields: booksFields,
      } as never);

      const res = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Invalid Operator',
          slug: 'bad-operator',
          selectedFields: ['title', 'finished'],
          allowedFilters: [{ field: 'finished', operators: ['gt'] }],
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_FILTER');
    });

    it('creates a validated custom endpoint and maps duplicate slug to 409 CONFLICT', async () => {
      authenticateOwnerA();
      jest.spyOn(prisma.collection, 'findFirst').mockResolvedValue({
        id: booksCollectionId,
        name: 'Reading List',
        fields: booksFields,
      } as never);
      jest
        .spyOn(prisma.customEndpoint, 'create')
        .mockResolvedValueOnce(mockEndpointWithRelations as never)
        .mockRejectedValueOnce(
          new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
            code: 'P2002',
            clientVersion: '6.5.0',
          }),
        );

      const createdRes = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Public Reading List',
          slug: 'reading-list',
          selectedFields: ['title', 'author', 'rating', 'finished'],
          allowedFilters: [
            { field: 'finished', operators: ['eq'] },
            { field: 'rating', operators: ['gte', 'lte'] },
          ],
          sort: { field: 'rating', direction: 'desc' },
          isActive: true,
        });

      expect(createdRes.status).toBe(201);
      expect(createdRes.body.data.path).toBe('/v1/data/reading-list');
      expect(createdRes.body.data.activeTokensCount).toBe(1);

      const conflictRes = await request(app)
        .post('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({
          collectionId: booksCollectionId,
          name: 'Duplicate Reading List',
          slug: 'reading-list',
          selectedFields: ['title'],
          allowedFilters: [],
        });

      expect(conflictRes.status).toBe(409);
      expect(conflictRes.body.error.code).toBe('CONFLICT');
    });
  });

  describe('GET, PATCH, DELETE /api/v1/endpoints/:id', () => {
    it('lists, updates active state, and deletes only user-owned endpoints', async () => {
      authenticateOwnerA();
      jest
        .spyOn(prisma.customEndpoint, 'findMany')
        .mockResolvedValue([mockEndpointWithRelations] as never);
      jest
        .spyOn(prisma.customEndpoint, 'findFirst')
        .mockResolvedValue(mockEndpointWithRelations as never);
      jest.spyOn(prisma.customEndpoint, 'update').mockResolvedValue({
        ...mockEndpointWithRelations,
        isActive: false,
      } as never);
      jest
        .spyOn(prisma.customEndpoint, 'deleteMany')
        .mockResolvedValue({ count: 1 });

      const listRes = await request(app)
        .get('/api/v1/endpoints')
        .set('Authorization', 'Bearer valid-owner-jwt');
      expect(listRes.status).toBe(200);
      expect(listRes.body.data).toHaveLength(1);

      const patchRes = await request(app)
        .patch(`/api/v1/endpoints/${readingEndpointId}`)
        .set('Authorization', 'Bearer valid-owner-jwt')
        .send({ isActive: false });
      expect(patchRes.status).toBe(200);
      expect(patchRes.body.data.isActive).toBe(false);

      const deleteRes = await request(app)
        .delete(`/api/v1/endpoints/${readingEndpointId}`)
        .set('Authorization', 'Bearer valid-owner-jwt');
      expect(deleteRes.status).toBe(200);
      expect(deleteRes.body.data).toEqual({ deleted: true });
    });
  });

  describe('Preview & Logs — Strict Field Projection, Sort & Redaction', () => {
    it('projects ONLY selectedFields (never leaking privateNotes) and applies sort', async () => {
      authenticateOwnerA();
      jest
        .spyOn(prisma.customEndpoint, 'findFirst')
        .mockResolvedValue(mockEndpointWithRelations as never);
      jest.spyOn(prisma.dataRecord, 'findMany').mockResolvedValue([
        {
          id: '10000000-0000-4000-8000-000000000001',
          collectionId: booksCollectionId,
          userId: ownerA.id,
          data: {
            title: 'Lower Rated Book',
            author: 'Author One',
            rating: 4.1,
            finished: true,
            privateNotes: 'TOP SECRET DIARY ENTRY',
          },
          createdAt: new Date('2026-11-29T01:00:00.000Z'),
          updatedAt: new Date('2026-11-29T01:00:00.000Z'),
        },
        {
          id: '10000000-0000-4000-8000-000000000002',
          collectionId: booksCollectionId,
          userId: ownerA.id,
          data: {
            title: 'Top Rated Book',
            author: 'Author Two',
            rating: 5.0,
            finished: true,
            privateNotes: 'ANOTHER SECRET NOTE',
          },
          createdAt: new Date('2026-11-29T02:00:00.000Z'),
          updatedAt: new Date('2026-11-29T02:00:00.000Z'),
        },
      ] as never);

      const res = await request(app)
        .get(`/api/v1/endpoints/${readingEndpointId}/preview?limit=5`)
        .set('Authorization', 'Bearer valid-owner-jwt');

      expect(res.status).toBe(200);
      const rows = res.body.data.responsePayload.data;
      expect(rows).toHaveLength(2);
      // Sorted by rating DESC
      expect(rows[0]).toEqual({
        title: 'Top Rated Book',
        author: 'Author Two',
        rating: 5.0,
        finished: true,
      });
      // Unselected `privateNotes` NEVER leaks
      expect(rows[0].privateNotes).toBeUndefined();
      expect(rows[1].privateNotes).toBeUndefined();
    });

    it('returns paginated endpoint logs with token prefix only (never tokenHash)', async () => {
      authenticateOwnerA();
      jest
        .spyOn(prisma.customEndpoint, 'findFirst')
        .mockResolvedValue(mockEndpointWithRelations as never);
      jest.spyOn(prisma.apiRequestLog, 'findMany').mockResolvedValue([
        {
          id: '90000000-0000-4000-8000-000000000001',
          userId: ownerA.id,
          endpointId: readingEndpointId,
          tokenId: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
          status: 200,
          latencyMs: 14,
          errorCode: null,
          createdAt: new Date('2026-11-29T09:00:00.000Z'),
          token: {
            id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
            name: 'Portfolio Site',
            prefix: 'hapi_9a82f1',
          },
        },
      ] as never);
      jest.spyOn(prisma.apiRequestLog, 'count').mockResolvedValue(1);

      const res = await request(app)
        .get(`/api/v1/endpoints/${readingEndpointId}/logs?page=1&limit=10`)
        .set('Authorization', 'Bearer valid-owner-jwt');

      expect(res.status).toBe(200);
      expect(res.body.meta.total).toBe(1);
      expect(res.body.data[0].token).toEqual({
        id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
        name: 'Portfolio Site',
        prefix: 'hapi_9a82f1',
      });
      expect(res.body.data[0].token.tokenHash).toBeUndefined();
    });
  });
});
