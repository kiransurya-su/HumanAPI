# HumanAPI

A personal data API platform where users store structured records on mobile, organize them into typed collections, and expose selected fields through read-only REST endpoints protected by scoped API tokens — with zero backend code written by the user.

## Architecture & Security Boundaries

- **Plane A — Management API (`/api/v1/*` & `/auth/*`)**: Authenticates the resource owner via Supabase Auth JWTs verified on the Express backend. Scoped `hapi_` tokens are strictly rejected on Plane A.
- **Plane B — Public Data API (`/v1/data/:slug`)**: Authenticates external API consumers exclusively via SHA-256 hashed, endpoint-scoped `hapi_<prefix>_<secret>` tokens.
- **Single Trusted Boundary**: Only `backend/` holds Supabase credentials and PostgreSQL connection strings. `mobile/` communicates solely with the Express backend (`EXPO_PUBLIC_API_URL`) and stores session tokens in device `Expo SecureStore`.

## Monorepo Layout

```text
HumanAPI/
├── backend/                  # Node.js + Express + TypeScript + Prisma + Zod + Pino
│   ├── prisma/               # Prisma schema & SQL migrations (RLS enabled)
│   ├── src/
│   │   ├── config/           # Env validation (Zod), Pino logger w/ redaction, strict CORS
│   │   ├── middleware/       # HTTPS guard, rate limits, Zod validator, Plane A JWT auth
│   │   ├── modules/          # Layered modules (routes, controller, service, repository, schemas)
│   │   ├── services/         # Prisma & Supabase Auth clients
│   │   ├── utils/            # Typed AppError, asyncHandler, response helpers
│   │   ├── app.ts            # Express app factory
│   │   └── server.ts         # HTTP server & graceful shutdown
│   └── tests/                # Jest + Supertest suites
└── mobile/                   # Expo (React Native) + Expo Router + Paper + TanStack Query + Zustand
    ├── app/                  # Splash, (auth)/{login,register}, (tabs)/{index,collections,...}
    └── src/                  # Dark-navy/violet theme, SecureStore vault, API client, hooks
```

## Quick Start (Phase 1)

1. Install workspace dependencies from the repository root:
   ```bash
   npm install
   npm run prisma:generate
   ```
2. Configure environment files:
   ```bash
   cp backend/.env.example backend/.env
   cp mobile/.env.example mobile/.env
   ```
3. Run database migrations (against your Supabase Postgres database):
   ```bash
   npm run prisma:migrate
   ```
4. Verify types and run tests:
   ```bash
   npm run typecheck
   npm test
   ```
5. Start development servers:
   ```bash
   npm run dev:backend
   npm run dev:mobile
   ```
