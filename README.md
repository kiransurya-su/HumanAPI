# HumanAPI

**HumanAPI** is a personal data API platform where users store structured personal data on mobile/web, organize it into typed JSONB collections, and expose selected fields through read-only REST endpoints (`GET /v1/data/:slug`) protected by 256-bit SHA-256 scoped API tokens (`hapi_<prefix>_<secret>`) — with zero backend code written by the user.

---

## Architecture & Security Model

- **Plane A — Owner Control Plane (`/auth/*` & `/api/v1/*`)**:
  - Authenticates resource owners exclusively via Supabase JWTs verified on the Express backend.
  - Every database query strictly filters by `userId` (`UUID`) for complete multi-tenant isolation, reinforced by PostgreSQL Row-Level Security (RLS).
  - Scoped `hapi_` tokens are strictly rejected on Plane A.
- **Plane B — Public Consumer Data Gateway (`GET /v1/data/:slug`)**:
  - Authenticates external consumers exclusively via SHA-256 hashed, endpoint-scoped `hapi_<prefix>_<secret>` tokens (`32` random secret bytes, shown once on creation).
  - Parameterized PostgreSQL JSONB query engine (`Prisma.sql` bound `$n` parameters + `GIN` index containment) supporting `eq`, `neq`, `gt`, `gte`, `lt`, `lte`, `contains`, field subsetting, sorting, and pagination (`limit <= 100`) with zero dynamic SQL interpolation.
- **Single Trusted Boundary**:
  - Only `backend/` holds Supabase keys and PostgreSQL credentials.
  - `mobile/` talks exclusively to the Express backend (`EXPO_PUBLIC_API_URL`) and stores owner sessions in `Expo SecureStore`.

---

## Monorepo Structure

```text
HumanAPI/
├── backend/                     # Node.js + Express + TypeScript + Prisma + Zod + Pino + Swagger
│   ├── prisma/                  # Prisma schema, RLS SQL migrations, and dev-only seed
│   ├── scripts/                 # Live Supabase connectivity diagnostic (`check-supabase.ts`)
│   ├── src/
│   │   ├── config/              # Zod env validation, Pino log redaction, strict CORS
│   │   ├── docs/                # OpenAPI 3.0.3 specification (`/api/docs` & `/api/docs.json`)
│   │   ├── middleware/          # HTTPS guard, per-plane rate limiters, JWT & hapi_ token auth
│   │   ├── modules/             # auth, users, collections, records, endpoints, api-tokens,
│   │   │                        # data-execution (parameterized JSONB engine), analytics
│   │   ├── services/            # Prisma, Supabase Auth, Supabase Storage (`resilientSupabaseFetch`)
│   │   └── utils/               # AppError, record schema validator, CSPRNG token crypto
│   └── tests/                   # 6 Jest + Supertest suites (Phases 1–6 security & adversarial)
├── mobile/                      # Expo SDK 54 + Expo Router + Gluestack UI v5 + UniWind (Tailwind v4)
│   ├── app/                     # (auth), (tabs), collections/*, endpoints/{builder,[id],tokens}, analytics
│   ├── src/                     # Typed API client, TanStack Query hooks, Zustand + SecureStore
│   └── eas.json                 # EAS Build profiles (development, preview APK, production AAB/iOS)
├── Dockerfile                   # Multi-stage non-root Alpine production container
├── railway.json                 # Railway Config-as-Code with pre-deploy Prisma migrations
├── render.yaml                  # Render Blueprint IaC
└── DEPLOYMENT.md                # Step-by-step Railway, Render, Supabase & EAS Build guide
```

---

## Local Development Quick Start

1. **Install dependencies & generate Prisma Client**:
   ```bash
   npm install
   npm run prisma:generate
   ```

2. **Configure environment files**:
   ```bash
   cp backend/.env.example backend/.env
   cp mobile/.env.example mobile/.env
   ```
   Populate `backend/.env` with your Supabase project credentials (`SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `DATABASE_URL`, `DIRECT_URL`).

3. **Apply migrations, verify Supabase & seed dev data**:
   ```bash
   npx prisma migrate deploy --schema=backend/prisma/schema.prisma
   npm run check:supabase
   npm run prisma:seed
   ```

4. **Start Backend & Mobile/Web Studio**:
   ```bash
   # Terminal 1 — Express API Gateway (http://localhost:4000 & http://localhost:4000/api/docs)
   npm run dev:backend

   # Terminal 2 — Expo Mobile / Web Studio (http://localhost:8081)
   npm run dev:mobile:clear
   ```

---

## Verification & Production Build Commands

| Command | Description |
| --- | --- |
| `npm run typecheck` | Type-checks both `backend` and `mobile` workspaces (`tsc --noEmit`) |
| `npm test` | Runs all 6 Jest + Supertest integration & adversarial security suites |
| `npm run build:backend` | Generates Prisma Client and compiles production backend to `backend/dist/` |
| `npm run check:supabase` | Verifies live Supabase Postgres, Auth, and Storage connectivity |

For cloud and mobile store deployment instructions, see [DEPLOYMENT.md](file:///Users/kiransurya/HumanAPI/DEPLOYMENT.md).
