# Deployment & Operations — Tavlo MVP

**Related**: [ARCHITECTURE](./ARCHITECTURE.md) · [SECURITY](./SECURITY.md) · [PHASE_13](../phases/PHASE_13.md)

---

## 1. Environments
- **Local Development**: Docker Compose for PostgreSQL 16; Vite dev server (`apps/web`) + NestJS watch mode (`apps/api`) with Vite proxy or CORS configured for `localhost`.
- **Staging / Production**:
  - **Web**: Static Vite bundle served via CDN/Nginx or reverse proxy.
  - **API**: Containerized Node.js (NestJS) service behind HTTPS reverse proxy.
  - **Database**: Managed PostgreSQL 16+ with automated daily snapshots.
  - **Object Storage**: Not provisioned in MVP (S3-compatible storage deferred until attachments are implemented).

---

## 2. Environment Variables (Required)
- `DATABASE_URL` — PostgreSQL connection string
- `PORT` — API listening port (default `3001` locally; injected by Render in staging)
- `FRONTEND_ORIGIN` — Exact allowed origin for CORS/CSRF checks
- `TRUST_PROXY_HOPS` — Bounded non-negative integer for Express `trust proxy` (`0` locally; keep `0` on Render until live staging request verifies the exact hop count)
- `SESSION_COOKIE_SECRET` / `NODE_ENV` — Controls `Secure` cookie flag and production mode
- `LOG_LEVEL` — `info` / `warn` / `error`

Never commit `.env` files with real secrets; maintain `.env.example` with safe placeholders.

---

## 3. Operational Readiness
- **Migrations**: Run `prisma migrate deploy` as a pre-start release step before rolling new API containers.
- **Healthcheck**: `GET /api/v1/health` verifies process liveness and executes `SELECT 1` against PostgreSQL.
- **Structured Logging**: JSON logs with `requestId`, `method`, `path`, `statusCode`, `durationMs`, and `userId` (never log passwords, session tokens, or full note bodies).
- **Backups & Recovery**: Automated daily PostgreSQL backups with documented restore verification drill prior to launch.

---

## 4. Production Docker Containers (Local Verification)
Production container definitions live in `apps/api/Dockerfile`, `apps/web/Dockerfile`, `apps/web/nginx.conf.template`, `apps/web/19-tavlo-env.envsh`, `.dockerignore`, and `docker-compose.prod.yml`. `apps/api/Dockerfile` installs pruned production dependencies for `@tavlo/api` (including `express`) and places generated Prisma Client artifacts alongside the resolved `@prisma/client` package so Node resolves `@prisma/client` normally without `NODE_PATH` or `.pnpm` internal path globbing.

1. **Build images**:
   - `docker build -f apps/api/Dockerfile -t tavlo-api:local .`
   - `docker build -f apps/web/Dockerfile -t tavlo-web:local .`
2. **Start PostgreSQL and apply migrations explicitly**:
   - `docker compose -f docker-compose.prod.yml up -d --wait postgres`
   - `docker compose -f docker-compose.prod.yml run --rm migrate`
3. **Start API and Web services**:
   - `docker compose -f docker-compose.prod.yml up -d --wait api web`
4. **Verify**:
   - `http://localhost:8080/` and direct SPA routes (`/app/graph`, `/app/search`) return `200`.
   - `http://localhost:8080/api/v1/health` proxies to the API and returns `200`.
5. **Shut down**:
   - `docker compose -f docker-compose.prod.yml down` (add `-v` only to discard local verification data).

*(Staging and production hosting provisioning remains pending live Render deployment and verification.)*

---

## 5. Render Free Staging & Manual Migration Runbook
The staging Blueprint lives in `render.yaml` (`tavlo-staging-db`, `tavlo-staging-api`, `tavlo-staging-web` in `oregon`).

- **Manual Render Configuration**:
  - After Blueprint creation, set `FRONTEND_ORIGIN` on `tavlo-staging-api` to the exact `https://<tavlo-staging-web>.onrender.com` origin.
  - `TRUST_PROXY_HOPS` is intentionally set to `0` in `render.yaml` as a temporary staging limitation; per-client IP rate limiting is not calibrated until a live staging request verifies Render's exact `X-Forwarded-For` hop count.
- **Manual Migration Procedure** (Render Free web services do not support pre-deploy commands or one-off jobs; never use `prisma db push` or automatic startup migrations):
  1. Create the Render Free PostgreSQL database (`tavlo-staging-db`).
  2. Obtain its **External Database URL** from the Render Dashboard.
  3. Store it temporarily in your trusted local shell (`export DATABASE_URL="..."`; never commit or print it).
  4. Check migration status: `pnpm --filter @tavlo/api exec prisma migrate status`.
  5. Apply migrations: `pnpm --filter @tavlo/api prisma:migrate:deploy`.
  6. Verify status again: `pnpm --filter @tavlo/api exec prisma migrate status`.
  7. Ensure `tavlo-staging-api` uses the **Internal Database URL** (`fromDatabase` `connectionString` in `render.yaml`).
- **30-Day Database Expiry**: Render Free PostgreSQL expires 30 days after creation (1 GB limit, no automated backups). Export staging data before expiration and re-run the manual migration procedure on any replacement database.
