import dotenv from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { PrismaClient, type Prisma } from '../generated/prisma';
import {
  validateRecordDataAgainstFields,
  type CollectionFieldDefinition,
} from '../src/utils/record-validator';
import { resilientSupabaseFetch } from '../src/utils/supabase-fetch';

dotenv.config({ override: true });

// CRITICAL GUARD: Seed script is strictly for local/dev environments only
if (process.env['NODE_ENV'] === 'production') {
  throw new Error('Refusing to run Prisma seed in production environment.');
}

const prisma = new PrismaClient();

const FALLBACK_DEMO_USER_ID = '00000000-0000-4000-8000-000000000001';
const DEMO_EMAIL = 'demo@humanapi.dev';
const DEMO_PASSWORD = 'DemoHumanAPI#2026';

async function resolveDemoAuthUserId(): Promise<string> {
  const supabaseUrl = process.env['SUPABASE_URL'];
  const secretKey =
    process.env['SUPABASE_SECRET_KEY'] || process.env['SUPABASE_SERVICE_ROLE_KEY'];

  if (!supabaseUrl || !secretKey || secretKey.includes('your_key')) {
    return FALLBACK_DEMO_USER_ID;
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: resilientSupabaseFetch },
  });

  const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
  const existing = listData?.users.find(
    (u) => u.email?.toLowerCase() === DEMO_EMAIL,
  );
  if (existing) {
    return existing.id;
  }

  const { data: created, error } = await admin.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: { display_name: 'Demo Builder' },
  });

  if (error || !created.user) {
    return FALLBACK_DEMO_USER_ID;
  }

  return created.user.id;
}

async function main(): Promise<void> {
  console.log('Seeding HumanAPI development data...');

  const resolvedUserId = await resolveDemoAuthUserId();
  if (resolvedUserId !== FALLBACK_DEMO_USER_ID) {
    await prisma.user.deleteMany({
      where: { email: DEMO_EMAIL, id: { not: resolvedUserId } },
    });
  }

  const demoUser = await prisma.user.upsert({
    where: { id: resolvedUserId },
    update: {
      email: DEMO_EMAIL,
      displayName: 'Demo Builder',
    },
    create: {
      id: resolvedUserId,
      email: DEMO_EMAIL,
      displayName: 'Demo Builder',
    },
  });

  const booksFields: CollectionFieldDefinition[] = [
    { key: 'title', type: 'string', required: true },
    { key: 'author', type: 'string', required: true },
    { key: 'rating', type: 'number', required: false },
    { key: 'finished', type: 'boolean', required: true },
    { key: 'completedAt', type: 'date', required: false },
    { key: 'metadata', type: 'json', required: false },
  ];

  const workoutsFields: CollectionFieldDefinition[] = [
    { key: 'exercise', type: 'string', required: true },
    { key: 'sets', type: 'number', required: true },
    { key: 'reps', type: 'number', required: true },
    { key: 'weightKg', type: 'number', required: true },
    { key: 'personalRecord', type: 'boolean', required: true },
    { key: 'loggedAt', type: 'date', required: true },
  ];

  const booksCollection = await prisma.collection.upsert({
    where: {
      userId_name: {
        userId: demoUser.id,
        name: 'Reading List',
      },
    },
    update: {
      description: 'Books read and rated throughout the year',
      fields: booksFields as unknown as Prisma.InputJsonValue,
    },
    create: {
      userId: demoUser.id,
      name: 'Reading List',
      description: 'Books read and rated throughout the year',
      fields: booksFields as unknown as Prisma.InputJsonValue,
    },
  });

  const workoutsCollection = await prisma.collection.upsert({
    where: {
      userId_name: {
        userId: demoUser.id,
        name: 'Strength Log',
      },
    },
    update: {
      description: 'Progressive overload gym sessions',
      fields: workoutsFields as unknown as Prisma.InputJsonValue,
    },
    create: {
      userId: demoUser.id,
      name: 'Strength Log',
      description: 'Progressive overload gym sessions',
      fields: workoutsFields as unknown as Prisma.InputJsonValue,
    },
  });

  await prisma.dataRecord.deleteMany({
    where: {
      userId: demoUser.id,
      collectionId: { in: [booksCollection.id, workoutsCollection.id] },
    },
  });

  const rawBookRecords = [
    {
      title: 'Designing Data-Intensive Applications',
      author: 'Martin Kleppmann',
      rating: 5,
      finished: true,
      completedAt: '2026-09-14',
      metadata: { genre: 'Systems Engineering', pages: 616 },
    },
    {
      title: 'Database Internals',
      author: 'Alex Petrov',
      rating: 4.8,
      finished: true,
      completedAt: '2026-10-28',
      metadata: { genre: 'Distributed Databases', pages: 376 },
    },
    {
      title: 'The Art of PostgreSQL',
      author: 'Dimitri Fontaine',
      finished: false,
      metadata: { genre: 'SQL', pages: 438 },
    },
  ];

  const rawWorkoutRecords = [
    {
      exercise: 'Barbell Squat',
      sets: 4,
      reps: 6,
      weightKg: 120,
      personalRecord: true,
      loggedAt: '2026-11-24T07:30:00Z',
    },
    {
      exercise: 'Bench Press',
      sets: 4,
      reps: 8,
      weightKg: 90,
      personalRecord: false,
      loggedAt: '2026-11-26T07:45:00Z',
    },
  ];

  await prisma.dataRecord.createMany({
    data: rawBookRecords.map((item) => ({
      userId: demoUser.id,
      collectionId: booksCollection.id,
      data: validateRecordDataAgainstFields(item, booksFields) as Prisma.InputJsonValue,
    })),
  });

  await prisma.dataRecord.createMany({
    data: rawWorkoutRecords.map((item) => ({
      userId: demoUser.id,
      collectionId: workoutsCollection.id,
      data: validateRecordDataAgainstFields(item, workoutsFields) as Prisma.InputJsonValue,
    })),
  });

  await prisma.customEndpoint.upsert({
    where: {
      userId_slug: {
        userId: demoUser.id,
        slug: 'reading-list',
      },
    },
    update: {
      collectionId: booksCollection.id,
      name: 'Public Reading List',
      selectedFields: ['title', 'author', 'rating', 'finished'],
      allowedFilters: [
        { field: 'finished', operators: ['eq'] },
        { field: 'rating', operators: ['gte', 'lte'] },
        { field: 'author', operators: ['contains', 'eq'] },
      ],
      sort: { field: 'rating', direction: 'desc' },
      isActive: true,
    },
    create: {
      userId: demoUser.id,
      collectionId: booksCollection.id,
      name: 'Public Reading List',
      slug: 'reading-list',
      method: 'GET',
      selectedFields: ['title', 'author', 'rating', 'finished'],
      allowedFilters: [
        { field: 'finished', operators: ['eq'] },
        { field: 'rating', operators: ['gte', 'lte'] },
        { field: 'author', operators: ['contains', 'eq'] },
      ],
      sort: { field: 'rating', direction: 'desc' },
      isActive: true,
    },
  });

  console.log('Seed completed: demo@humanapi.dev, 2 collections, 5 records, 1 sample endpoint.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
