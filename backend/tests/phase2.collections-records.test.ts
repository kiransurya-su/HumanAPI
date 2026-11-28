import request from 'supertest';
import { app } from '../src/app';
import { prisma } from '../src/services/prisma.service';
import { supabaseService } from '../src/services/supabase.service';

describe('Phase 2 — Collections, Dynamic Record Schema Validation, Ownership Isolation & JSON I/O', () => {
  const userA = {
    id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    email: 'owner-a@humanapi.dev',
    displayName: 'Owner A',
    avatarUrl: null,
    createdAt: new Date('2026-11-28T00:00:00.000Z'),
    updatedAt: new Date('2026-11-28T00:00:00.000Z'),
  };

  const userB = {
    id: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    email: 'owner-b@humanapi.dev',
    displayName: 'Owner B',
    avatarUrl: null,
    createdAt: new Date('2026-11-28T00:00:00.000Z'),
    updatedAt: new Date('2026-11-28T00:00:00.000Z'),
  };

  const collectionId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const recordId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  const booksSchemaFields = [
    { key: 'title', type: 'string', required: true },
    { key: 'pages', type: 'number', required: true },
    { key: 'finished', type: 'boolean', required: true },
    { key: 'completedAt', type: 'date', required: false },
    { key: 'meta', type: 'json', required: false },
  ];

  const mockCollectionA = {
    id: collectionId,
    userId: userA.id,
    name: 'Books',
    description: 'Technical reading tracker',
    fields: booksSchemaFields,
    createdAt: new Date('2026-11-28T01:00:00.000Z'),
    updatedAt: new Date('2026-11-28T01:00:00.000Z'),
    _count: { records: 2, endpoints: 0 },
  };

  function mockAuthAs(user: typeof userA) {
    jest.spyOn(supabaseService, 'verifyAccessToken').mockResolvedValue({
      id: user.id,
      email: user.email,
      displayName: user.displayName,
    });
    jest.spyOn(prisma.user, 'upsert').mockResolvedValue(user);
  }

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('Collections CRUD & Schema Validation', () => {
    it('creates a collection with all 5 supported field types', async () => {
      mockAuthAs(userA);
      const createSpy = jest
        .spyOn(prisma.collection, 'create')
        .mockResolvedValue(mockCollectionA as never);

      const res = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          name: 'Books',
          description: 'Technical reading tracker',
          fields: booksSchemaFields,
        });

      expect(res.status).toBe(201);
      expect(createSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            userId: userA.id,
            name: 'Books',
          }),
        }),
      );
      expect(res.body.data.fields).toHaveLength(5);
      expect(res.body.data.recordsCount).toBe(2);
    });

    it('rejects collection schemas with unsafe SQL/JSON keys or duplicate field names', async () => {
      mockAuthAs(userA);

      const badKeyRes = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          name: 'Unsafe',
          fields: [{ key: "title'; DROP TABLE users;--", type: 'string', required: true }],
        });

      expect(badKeyRes.status).toBe(400);
      expect(badKeyRes.body.error.code).toBe('VALIDATION_ERROR');

      const dupKeyRes = await request(app)
        .post('/api/v1/collections')
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          name: 'Duplicate',
          fields: [
            { key: 'Title', type: 'string', required: true },
            { key: 'title', type: 'number', required: false },
          ],
        });

      expect(dupKeyRes.status).toBe(400);
      expect(dupKeyRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('enforces ownership isolation when User B accesses User A collection', async () => {
      mockAuthAs(userB);
      const findFirstSpy = jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(null);

      const res = await request(app)
        .get(`/api/v1/collections/${collectionId}`)
        .set('Authorization', 'Bearer jwt-user-b');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('COLLECTION_NOT_FOUND');
      expect(findFirstSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: collectionId, userId: userB.id },
        }),
      );
    });
  });

  describe('Records CRUD & Strict Collection Field Validation', () => {
    it('accepts valid record data matching string, number, boolean, date, and json fields', async () => {
      mockAuthAs(userA);
      jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(mockCollectionA as never);

      const validPayload = {
        title: 'Database Internals',
        pages: 376,
        finished: true,
        completedAt: '2026-10-28T14:30:00Z',
        meta: { edition: 1, tags: ['storage', 'distributed'] },
      };

      jest.spyOn(prisma.dataRecord, 'create').mockResolvedValue({
        id: recordId,
        collectionId,
        userId: userA.id,
        data: validPayload,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const res = await request(app)
        .post(`/api/v1/collections/${collectionId}/records`)
        .set('Authorization', 'Bearer jwt-user-a')
        .send({ data: validPayload });

      expect(res.status).toBe(201);
      expect(res.body.data.data).toEqual(validPayload);
    });

    it('rejects record writes with missing required fields, wrong types, invalid dates, or undeclared keys', async () => {
      mockAuthAs(userA);
      jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(mockCollectionA as never);

      const res = await request(app)
        .post(`/api/v1/collections/${collectionId}/records`)
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          data: {
            // missing required `title`
            pages: '376', // wrong type: string instead of number
            finished: true,
            completedAt: 'not-a-valid-iso-date',
            meta: 'primitive-string-not-json-object',
            rogueField: 'should-be-rejected',
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'data.rogueField' }),
          expect.objectContaining({ path: 'data.title' }),
          expect.objectContaining({ path: 'data.pages' }),
          expect.objectContaining({ path: 'data.completedAt' }),
          expect.objectContaining({ path: 'data.meta' }),
        ]),
      );
    });

    it('merges partial PATCH /api/v1/records/:id updates and re-validates against collection schema', async () => {
      mockAuthAs(userA);
      const existingRecordWithCollection = {
        id: recordId,
        collectionId,
        userId: userA.id,
        data: {
          title: 'Designing Data-Intensive Applications',
          pages: 616,
          finished: false,
        },
        createdAt: new Date(),
        updatedAt: new Date(),
        collection: mockCollectionA,
      };

      jest
        .spyOn(prisma.dataRecord, 'findFirst')
        .mockResolvedValueOnce(existingRecordWithCollection as never)
        .mockResolvedValueOnce({
          ...existingRecordWithCollection,
          data: {
            title: 'Designing Data-Intensive Applications',
            pages: 616,
            finished: true,
            completedAt: '2026-11-28',
          },
        } as never);
      jest.spyOn(prisma.dataRecord, 'updateMany').mockResolvedValue({ count: 1 });

      const res = await request(app)
        .patch(`/api/v1/records/${recordId}`)
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          data: {
            finished: true,
            completedAt: '2026-11-28',
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.data.data.finished).toBe(true);
      expect(res.body.data.data.completedAt).toBe('2026-11-28');
    });

    it('blocks User B from deleting User A record via repository userId filter', async () => {
      mockAuthAs(userB);
      const deleteSpy = jest
        .spyOn(prisma.dataRecord, 'deleteMany')
        .mockResolvedValue({ count: 0 });

      const res = await request(app)
        .delete(`/api/v1/records/${recordId}`)
        .set('Authorization', 'Bearer jwt-user-b');

      expect(res.status).toBe(404);
      expect(deleteSpy).toHaveBeenCalledWith({
        where: { id: recordId, userId: userB.id },
      });
    });
  });

  describe('JSON Import & Export', () => {
    it('validates every row on bulk JSON import and rejects invalid rows with index path', async () => {
      mockAuthAs(userA);
      jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(mockCollectionA as never);

      const badBatchRes = await request(app)
        .post(`/api/v1/collections/${collectionId}/records/import`)
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          records: [
            { title: 'Valid Book', pages: 200, finished: true },
            { title: 'Invalid Pages Book', pages: 'two-hundred', finished: false },
          ],
        });

      expect(badBatchRes.status).toBe(400);
      expect(badBatchRes.body.error.code).toBe('VALIDATION_ERROR');
      expect(badBatchRes.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ path: 'records[1].pages' }),
        ]),
      );

      jest.spyOn(prisma.dataRecord, 'createMany').mockResolvedValue({ count: 2 });

      const goodBatchRes = await request(app)
        .post(`/api/v1/collections/${collectionId}/records/import`)
        .set('Authorization', 'Bearer jwt-user-a')
        .send({
          records: [
            { title: 'Book One', pages: 200, finished: true },
            { title: 'Book Two', pages: 310, finished: false },
          ],
        });

      expect(goodBatchRes.status).toBe(201);
      expect(goodBatchRes.body.data).toEqual({ importedCount: 2 });
    });

    it('exports collection schema and records as portable JSON', async () => {
      mockAuthAs(userA);
      jest
        .spyOn(prisma.collection, 'findFirst')
        .mockResolvedValue(mockCollectionA as never);
      jest.spyOn(prisma.dataRecord, 'findMany').mockResolvedValue([
        {
          id: recordId,
          collectionId,
          userId: userA.id,
          data: { title: 'Book One', pages: 200, finished: true },
          createdAt: new Date('2026-11-28T02:00:00.000Z'),
          updatedAt: new Date('2026-11-28T02:00:00.000Z'),
        },
      ]);

      const res = await request(app)
        .get(`/api/v1/collections/${collectionId}/records/export`)
        .set('Authorization', 'Bearer jwt-user-a');

      expect(res.status).toBe(200);
      expect(res.body.data.collection.name).toBe('Books');
      expect(res.body.data.count).toBe(1);
      expect(res.body.data.records).toEqual([
        { title: 'Book One', pages: 200, finished: true },
      ]);
    });
  });
});
