# syntax=docker/dockerfile:1

FROM node:22-slim AS builder

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@10.29.3 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY e2e/package.json ./e2e/

RUN pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/api ./apps/api

RUN pnpm --filter @tavlo/shared build \
  && pnpm --filter @tavlo/api prisma:generate \
  && pnpm --filter @tavlo/api build \
  && PRISMA_GENERATED_DIR=$(node -e "const path = require('path'); const clientPkg = require.resolve('@prisma/client/package.json', { paths: ['/app/apps/api'] }); const generatedPkg = require.resolve('.prisma/client/package.json', { paths: [path.dirname(clientPkg)] }); console.log(path.resolve(path.dirname(generatedPkg), '..'));") \
  && mkdir -p /app/.prisma-generated \
  && cp -R "$PRISMA_GENERATED_DIR"/. /app/.prisma-generated/

FROM node:22-slim AS prod-deps

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

RUN corepack enable && corepack prepare pnpm@10.29.3 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY e2e/package.json ./e2e/

RUN pnpm install --prod --frozen-lockfile --filter @tavlo/api...

FROM node:22-slim AS runner

RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=3001

WORKDIR /app

COPY --from=prod-deps --chown=node:node /app/package.json ./package.json
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=prod-deps --chown=node:node /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/.prisma-generated /tmp/.prisma-generated
RUN PRISMA_DEST=$(node -e "const fs = require('fs'); const path = require('path'); console.log(path.resolve(path.dirname(fs.realpathSync(require.resolve('@prisma/client/package.json', { paths: ['/app/apps/api'] }))), '..', '..', '.prisma'));") \
  && mkdir -p "$PRISMA_DEST" \
  && cp -R /tmp/.prisma-generated/. "$PRISMA_DEST/" \
  && chown -R node:node "$PRISMA_DEST" \
  && rm -rf /tmp/.prisma-generated

COPY --from=builder --chown=node:node /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder --chown=node:node /app/packages/shared/dist ./packages/shared/dist

COPY --from=builder --chown=node:node /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder --chown=node:node /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=node:node /app/apps/api/prisma ./apps/api/prisma

USER node

EXPOSE 3001

CMD ["node", "apps/api/dist/main.js"]
