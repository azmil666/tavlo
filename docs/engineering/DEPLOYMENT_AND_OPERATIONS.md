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
- `PORT` — API listening port (default `3000` or `4000`)
- `FRONTEND_ORIGIN` — Exact allowed origin for CORS/CSRF checks
- `SESSION_COOKIE_SECRET` / `NODE_ENV` — Controls `Secure` cookie flag and production mode
- `LOG_LEVEL` — `info` / `warn` / `error`

Never commit `.env` files with real secrets; maintain `.env.example` with safe placeholders.

---

## 3. Operational Readiness
- **Migrations**: Run `prisma migrate deploy` as a pre-start release step before rolling new API containers.
- **Healthcheck**: `GET /api/v1/health` verifies process liveness and executes `SELECT 1` against PostgreSQL.
- **Structured Logging**: JSON logs with `requestId`, `method`, `path`, `statusCode`, `durationMs`, and `userId` (never log passwords, session tokens, or full note bodies).
- **Backups & Recovery**: Automated daily PostgreSQL backups with documented restore verification drill prior to launch.
