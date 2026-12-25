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
