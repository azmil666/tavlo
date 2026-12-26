# syntax=docker/dockerfile:1

FROM node:22-slim AS builder

RUN corepack enable && corepack prepare pnpm@10.29.3 --activate

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared/package.json ./packages/shared/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY e2e/package.json ./e2e/

RUN pnpm install --frozen-lockfile

COPY packages/shared ./packages/shared
COPY apps/web ./apps/web

RUN pnpm --filter @tavlo/shared build && pnpm --filter @tavlo/web build

FROM nginx:1.30.9-alpine AS runner

ENV NGINX_ENTRYPOINT_LOCAL_RESOLVERS=1

COPY --chmod=755 apps/web/19-tavlo-env.envsh /docker-entrypoint.d/19-tavlo-env.envsh
COPY apps/web/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
