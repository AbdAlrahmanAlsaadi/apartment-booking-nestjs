# syntax=docker/dockerfile:1

# ---------- Stage 1: install all dependencies (incl. dev, for the build) ----------
FROM node:22-alpine AS deps
# Prisma needs OpenSSL on Alpine; libc6-compat helps native modules.
RUN apk add --no-cache openssl libc6-compat
WORKDIR /app
COPY package.json package-lock.json ./
# Schema is needed because the postinstall script runs `prisma generate`.
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma.config.ts ./
# prisma generate (postinstall) loads prisma.config.ts, which requires
# DATABASE_URL to resolve; a dummy build-time value is enough because
# generate never connects. The real URL is injected at runtime.
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" npm ci

# ---------- Stage 2: compile TypeScript ----------
FROM deps AS build
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
COPY prisma ./prisma
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" npx prisma generate && npm run build

# ---------- Stage 3: slim production runtime ----------
FROM node:22-alpine AS runtime
RUN apk add --no-cache openssl libc6-compat wget
ENV NODE_ENV=production
WORKDIR /app

# Production dependencies only. `prisma` is a runtime dependency because
# the entrypoint applies migrations with `prisma migrate deploy` on boot.
COPY package.json package-lock.json ./
COPY prisma/schema.prisma ./prisma/schema.prisma
COPY prisma.config.ts ./
RUN DATABASE_URL="postgresql://build:build@localhost:5432/build?schema=public" npm ci --omit=dev && npm cache clean --force

# Compiled app, migrations (applied on boot) and the admin panel assets.
COPY --from=build /app/dist ./dist
COPY prisma/migrations ./prisma/migrations
COPY public ./public
COPY docker-entrypoint.sh ./

# Upload folders are created by the app at runtime; make sure the
# non-root user can write them. NOTE: on free hosting the filesystem is
# ephemeral — uploaded files are lost on redeploy/restart.
RUN mkdir -p public-uploads/avatars public-uploads/apartments private-uploads/identity \
  && chown -R node:node /app \
  && chmod +x docker-entrypoint.sh
USER node

EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-3000}/api/v1/health" || exit 1

ENTRYPOINT ["./docker-entrypoint.sh"]
