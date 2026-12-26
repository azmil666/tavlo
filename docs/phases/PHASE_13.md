# Phase 13 — Deployment, Observability & Production Readiness

**Related**: [DEPLOYMENT_AND_OPERATIONS](../engineering/DEPLOYMENT_AND_OPERATIONS.md) · [SECURITY](../engineering/SECURITY.md)

## 1. Scope
Package Tavlo for production deployment, configure environment/secrets management, automated database migrations, structured logging, healthchecks, and backup/restore verification.

## 2. Prerequisites
- **Phase 12** complete (all tests & audits passing).

## 3. Tasks
1. Create production `Dockerfile`s (multi-stage builds for `apps/api` and `apps/web` static bundle) and verify locally.
2. Configure pre-deploy `prisma migrate deploy` step.
3. Implement structured JSON request logging (redacting cookies, passwords, and note content) and unhandled exception reporting.
4. Verify production cookie flags (`Secure`, `HttpOnly`, `SameSite=Lax`) behind TLS reverse proxy.
5. Document and test PostgreSQL backup & restore procedure in staging.
6. Run final smoke suite against staging URL (`/`, register, write, link, graph, search, logout).

## 4. Deliverables
- Production container images / build artifacts.
- Staging/production deployment configuration & verified backup/restore runbook.

## 5. Acceptance Criteria
- Clean production build succeeds with zero errors.
- `GET /api/v1/health` returns `200` in staging/production.
- Staging smoke test passes end-to-end over HTTPS with `Secure` session cookies.
- Database restore drill succeeds.

## 6. Tests
- Production Docker build verification + staging Playwright smoke test.

## 7. Risks & Mitigations
- *Risk*: Misconfigured `FRONTEND_ORIGIN` or proxy headers breaks `Secure` cookies in production.
- *Mitigation*: Enable `trust proxy` in NestJS behind TLS terminator and verify cookie attributes in staging smoke test.

## 8. Non-Goals
- No S3 attachment bucket provisioning (deferred until post-MVP attachments) or multi-region active-active clustering.

## 9. Exit Gate
Staging/production deployment verified, healthcheck green, backup/restore tested, and launch checklist signed off.

## 10. Implementation Status
- **Milestone 0 (Production Readiness Audit)**: Completed (read-only audit).
- **Milestone 1 (Production Docker Containers)**: Completed and locally verified:
  - Added `.dockerignore`, `apps/api/Dockerfile` (multi-stage `node:22-slim`, non-root `node` user, pruned prod dependencies, Prisma Client + migrations), `apps/web/Dockerfile` (`nginx:1.27-alpine`), `apps/web/nginx.conf` (SPA fallback + `/api/` reverse proxy), and `docker-compose.prod.yml`.
  - Verified both image builds, non-root execution, `@prisma/client` + `argon2` loading, explicit `prisma migrate deploy` via `migrate`, SPA fallback, `/api/v1/health`, auth registration/login + `HttpOnly; Secure; SameSite=Lax` cookies, and PostgreSQL persistence across container restart.
- **Milestone 1.1 (Docker Dependency & Runtime Hardening)**: Completed:
  - Declared `express` (`^5.2.1`) directly in `apps/api/package.json` and updated `pnpm-lock.yaml`, removing the `NODE_PATH` workaround from `apps/api/Dockerfile`.
  - Replaced `.pnpm/@prisma+client*` shell globbing in `apps/api/Dockerfile` with Node module-resolution (`require.resolve` + `realpathSync`) to place generated Prisma Client artifacts alongside `@prisma/client` in `runner`.
- **Milestone 1.2 (Update Nginx Base Image)**: Completed:
  - Updated `apps/web/Dockerfile` from `nginx:1.27-alpine` to `nginx:1.30.9-alpine` (verified multi-arch `linux/amd64` and `linux/arm64`).
  - Verified `nginx -v` (`nginx/1.30.9`), Nginx config validation inside the Compose network, static assets, SPA routes (`/`, `/app/graph`, `/app/search`), and `/api/v1/health` proxy.
- **Milestone 2.0 & 2.0.1 (Render Free Architecture & Design Review)**: Completed (read-only audits).
- **Milestone 2.1 (Render Free Deployment Configuration)**: Completed locally (not yet deployed to Render):
  - Added root `render.yaml` (`tavlo-staging-db`, `tavlo-staging-api`, `tavlo-staging-web` on `free` plan in `oregon`, `dockerContext: .`, `fromService.envVarKey` for `RENDER_EXTERNAL_HOSTNAME`).
  - Replaced static `apps/web/nginx.conf` with `apps/web/nginx.conf.template`, `/etc/nginx/templates/default.conf.template`, and `/docker-entrypoint.d/19-tavlo-env.envsh` (`PORT` default `80`, `API_UPSTREAM` default `http://api:3001` or `https://${API_HOST}`, `NGINX_ENVSUBST_FILTER`, `resolver ... valid=30s ipv6=off`, `proxy_ssl_server_name on`, `Host ${API_HOST_HEADER}`, `90s` read timeout).
  - Updated `apps/api/src/main.ts` to bind `0.0.0.0` and `apps/api/src/app.setup.ts` to support bounded `TRUST_PROXY_HOPS` (default `0`, rejecting non-integers/booleans), with unit/Supertest coverage in `apps/api/src/app.setup.spec.ts`.
  - Documented the Render Free manual migration runbook and 30-day database expiry in `DEPLOYMENT_AND_OPERATIONS.md`.
- **Remaining Staging Tasks**: Provision `render.yaml` on Render, run manual `prisma migrate deploy` against `tavlo-staging-db`, set `FRONTEND_ORIGIN`, verify live `X-Forwarded-For` hop count to calibrate `TRUST_PROXY_HOPS`, verify live DNS refresh/cold-start behavior, and run staging smoke tests.
