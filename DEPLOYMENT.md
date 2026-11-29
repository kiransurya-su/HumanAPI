# HumanAPI — Production Deployment Guide

This guide covers deploying the **HumanAPI Express Backend** (`backend/`) to **Railway** or **Render**, configuring **Supabase PostgreSQL + Auth + Storage** for production, and building **Mobile (Android / iOS) & Web** releases using **Expo Application Services (EAS)**.

---

## 1. Production Security Checklist (Before Deploying)

1. **Supabase Auth Email Verification**:
   - In your Supabase Dashboard → **Authentication → Providers → Email**, keep **Confirm email** enabled in production and configure a custom SMTP provider (Resend, Postmark, AWS SES, or SendGrid).
   - Keep `SUPABASE_AUTO_CONFIRM_SIGNUP=false` in production (already set by default when `NODE_ENV=production`).
2. **Database Connection Pooling**:
   - Set `DATABASE_URL` to Supabase's **Transaction Pooler** (`port 6543`, ending with `?pgbouncer=true&connection_limit=10`).
   - Set `DIRECT_URL` to Supabase's **Session Pooler / Direct URL** (`port 5432`) for `prisma migrate deploy`.
   - URL-encode special characters in your DB password (`@` → `%40`, `#` → `%23`).
3. **Strict Trust Boundary**:
   - **Never** place `SUPABASE_SECRET_KEY`, `DATABASE_URL`, or `DIRECT_URL` in `mobile/.env` or `mobile/eas.json`.
   - `mobile/` only receives `EXPO_PUBLIC_API_URL` (`https://your-backend-domain`).
4. **Strict Plane A CORS**:
   - Set `CORS_ORIGINS` on the backend to your exact production web studio domain(s), e.g. `https://studio.humanapi.dev`.
   - Plane B (`GET /v1/data/:slug`) automatically permits cross-origin `GET` requests authenticated via `Authorization: Bearer hapi_...`.

---

## 2. Deploy Backend to Railway (Recommended)

This repository includes [Dockerfile](file:///Users/kiransurya/HumanAPI/Dockerfile) and [railway.json](file:///Users/kiransurya/HumanAPI/railway.json) configured with automatic `prisma migrate deploy` pre-deploy migrations and `/health` readiness checks.

### Option A — Deploy via Railway CLI
```bash
# Install Railway CLI if needed
npm install -g @railway/cli

# From the repository root (/Users/kiransurya/HumanAPI):
railway up

# Set required production environment variables:
railway variable set \
  NODE_ENV=production \
  PORT=4000 \
  SUPABASE_AUTO_CONFIRM_SIGNUP=false \
  CORS_ORIGINS="https://your-web-studio.up.railway.app" \
  DATABASE_URL="postgresql://postgres.<PROJECT_REF>:<ENCODED_PWD>@aws-1-ap-northeast-1.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=10" \
  DIRECT_URL="postgresql://postgres.<PROJECT_REF>:<ENCODED_PWD>@aws-1-ap-northeast-1.pooler.supabase.com:5432/postgres" \
  SUPABASE_URL="https://<PROJECT_REF>.supabase.co" \
  SUPABASE_PUBLISHABLE_KEY="sb_publishable_..." \
  SUPABASE_SECRET_KEY="sb_secret_..." \
  SUPABASE_JWKS_URL="https://<PROJECT_REF>.supabase.co/auth/v1/.well-known/jwks.json"

# Generate a public HTTPS domain:
railway domain
```

### Option B — Deploy via GitHub Integration
1. Push the repository to GitHub.
2. In Railway, click **New Project → Deploy from GitHub repo** and select `HumanAPI`.
3. Railway automatically detects `railway.json` + `Dockerfile`, runs `npx prisma migrate deploy --schema=prisma/schema.prisma`, starts `node dist/server.js`, and verifies `GET /health`.

---

## 3. Deploy Backend to Render

This repository includes a Render Blueprint at [render.yaml](file:///Users/kiransurya/HumanAPI/render.yaml).

1. Push the repository to GitHub.
2. In Render Dashboard, click **New → Blueprint** and connect your `HumanAPI` repository.
3. Fill in the prompted secret environment variables (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, `SUPABASE_JWKS_URL`, `CORS_ORIGINS`).
4. Click **Apply**. Render builds the multi-stage `Dockerfile`, runs `prisma migrate deploy`, and serves HTTPS traffic with health checks on `/health`.

---

## 4. Build Mobile (Android / iOS) with Expo EAS Build

Mobile build profiles are pre-configured in [mobile/eas.json](file:///Users/kiransurya/HumanAPI/mobile/eas.json).

1. Install EAS CLI and sign in:
   ```bash
   npm install -g eas-cli
   eas login
   ```
2. Update `EXPO_PUBLIC_API_URL` inside [mobile/eas.json](file:///Users/kiransurya/HumanAPI/mobile/eas.json) (`preview` and `production` profiles) to your deployed HTTPS backend URL (e.g. `https://humanapi-backend-production.up.railway.app`).
3. Build an installable **Android APK** (`preview` profile) for direct device testing:
   ```bash
   cd mobile
   eas build --platform android --profile preview
   ```
4. Build production store binaries (**Android App Bundle `.aab`** / **iOS App Store**):
   ```bash
   cd mobile
   eas build --platform all --profile production
   ```

---

## 5. Export Static Web Studio (Netlify / Vercel / Cloudflare Pages)

To host the Gluestack UI v5 Web Studio alongside your deployed backend:

```bash
cd mobile
EXPO_PUBLIC_API_URL="https://your-backend-domain" npx expo export --platform web
```

Upload the generated `mobile/dist/` folder to Cloudflare Pages, Netlify, Vercel, or Railway Static Hosting, and add its HTTPS origin to `CORS_ORIGINS` on the backend.
