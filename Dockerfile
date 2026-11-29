# ==============================================================================
# HumanAPI Backend — Multi-Stage Production Dockerfile (Railway / Render / Cloud)
# ==============================================================================
FROM node:22-alpine AS builder

RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

# Copy workspace manifests for reproducible dependency installation
COPY package.json package-lock.json tsconfig.base.json ./
COPY backend/package.json ./backend/package.json

# Create stub mobile manifest so npm workspaces lockfile resolves cleanly without mobile deps
RUN mkdir -p mobile && echo '{"name":"@humanapi/mobile","version":"0.1.0","private":true}' > mobile/package.json

RUN npm ci --workspace=backend --include-workspace-root=false

# Copy backend source & Prisma schema, generate client, and compile TypeScript
COPY backend ./backend
RUN npm run build --workspace=backend

# Prune devDependencies for lean runtime image
RUN npm prune --omit=dev --workspace=backend

# ------------------------------------------------------------------------------
# Runtime Stage (non-root user)
# ------------------------------------------------------------------------------
FROM node:22-alpine AS runner

RUN apk add --no-cache openssl libc6-compat
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=4000

COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/backend/package.json ./backend/package.json
COPY --from=builder --chown=node:node /app/backend/prisma ./backend/prisma
COPY --from=builder --chown=node:node /app/backend/generated ./backend/generated
COPY --from=builder --chown=node:node /app/backend/dist ./backend/dist

USER node
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:${PORT:-4000}/health || exit 1

WORKDIR /app/backend
CMD ["node", "dist/server.js"]
