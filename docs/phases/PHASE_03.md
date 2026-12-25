# Phase 03 — Authentication, Sessions & Personal Workspace Provisioning

**Related**: [PRD](../product/PRD.md) · [API_SPEC](../engineering/API_SPEC.md) · [SECURITY](../engineering/SECURITY.md)

## 1. Scope
Implement secure user registration, login, logout, session management via `HttpOnly` cookies, automatic 1:1 personal workspace provisioning, and auth UI screens (`/login`, `/register`, `/app/settings`).

## 2. Prerequisites
- **Phase 01** (Auth UI primitives) and **Phase 02** (`User`, `Session`, `Workspace` tables).

## 3. Tasks
1. Implement `AuthService` with Argon2id/bcrypt password hashing, SHA-256 hashed session tokens, and `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie handling.
2. Implement `POST /api/v1/auth/register` (atomic `User` + `Workspace` + optional starter page per `OQ-007`), `login`, `logout`, `GET /api/v1/auth/me`, and `PATCH /api/v1/auth/me`.
3. Implement `SessionAuthGuard` and `GET/PATCH /api/v1/workspace`.
4. Add auth rate limiting and CSRF origin/header protection.
5. Build `/login`, `/register`, `/app/settings` (profile, workspace name, password change, logout) and frontend `AuthProvider` route guards.

## 4. Deliverables
- Backend `AuthModule` & `WorkspaceModule`.
- Frontend auth pages, settings page, and protected `/app/*` routing.

## 5. Acceptance Criteria
- Unauthenticated requests to `/api/v1/workspace` return `401`.
- Registering creates exactly 1 `User` and 1 `Workspace` and logs the user in.
- Logging out deletes the `Session` row and clears the cookie.
- Authenticated users visiting `/login` or `/register` redirect to `/app`.

## 6. Tests
- Unit: password hashing & DTO validation.
- Integration: register, duplicate email `409`, wrong password generic `401`, logout revokes cookie, rate-limit trigger.
- E2E: register -> reload persists session -> update workspace name -> logout -> redirect to `/login`.

## 7. Risks & Mitigations
- *Risk*: Cookie not sent in local dev if frontend and API ports differ.
- *Mitigation*: Configure Vite dev proxy `/api` -> NestJS API so cookies remain same-origin in dev.

## 8. Non-Goals
- No OAuth/SSO, password-reset emails, or multi-user workspace invitations.

## 9. Exit Gate & Implementation Status
- **Completed and verified**:
  - `AuthModule` & `AuthService` with Argon2id password hashing, 32-byte random session tokens, SHA-256 token hashing in PostgreSQL, 14-day sliding / 30-day absolute session policy (`OQ-005` / `DEC-013`), and `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookies.
  - `POST /api/v1/auth/register` (atomic `User` + `Workspace` + `"Welcome to Tavlo"` starter page per `OQ-007` / `DEC-014` + `Session`), `login`, `logout`, `GET /api/v1/auth/me`, and `PATCH /api/v1/auth/me` (with password verification & revocation of other sessions on password change).
  - `SessionAuthGuard`, `@CurrentAuth()`, `WorkspaceModule`, `GET /api/v1/workspace`, and `PATCH /api/v1/workspace` with strict owner-only isolation.
  - Security hardening: `helmet` headers & CSP, `FRONTEND_ORIGIN` CORS allowlist, `CsrfOriginGuard` (`Origin`/`Referer` + `X-Requested-With`), and `AuthRateLimitGuard` (`429 RATE_LIMITED`).
  - Frontend `AuthProvider`, `ProtectedRoute`, `PublicOnlyRoute`, `/login`, `/register`, `/app/settings`, and Playwright E2E + Axe verification across all Phase 01 & Phase 03 journeys.
- **Blocked / Not started**: None. Phase 03 exit gate is satisfied.
