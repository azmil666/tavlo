# Security Specification — Tavlo MVP

**Related**: [ARCHITECTURE](./ARCHITECTURE.md) · [API_SPEC](./API_SPEC.md) · [TESTING_STRATEGY](./TESTING_STRATEGY.md)

---

## 1. Authentication & Session Management
- **Password Hashing**: Argon2id (or bcrypt cost >= 12) with per-user salt; minimum password length 10 characters.
- **Session Tokens**:
  - 32-byte cryptographically random token (`crypto.randomBytes(32)`).
  - Only the **SHA-256 hash** (`token_hash`) is stored in PostgreSQL `sessions`.
  - Cookie flags: `HttpOnly`, `SameSite=Lax`, `Path=/`, `Secure` (enabled whenever `NODE_ENV=production` / HTTPS).
  - Idle/absolute expiration: e.g., 14-day sliding or 30-day absolute expiry (exact TTL tracked in `OPEN_QUESTIONS.md`).
- **Account Enumeration Prevention**: Login returns generic `401 Invalid email or password` for both unknown email and wrong password.

## 2. Authorization & IDOR Prevention
- **Single-Owner Workspace Model**: Every domain query (`pages`, `page_links`, `tags`, `collections`, `page_revisions`, `search`) **must** scope by `workspaceId` derived from the authenticated `Session -> User -> Workspace`.
- **No Client-Supplied Ownership**: Never accept `userId` or `workspaceId` from request bodies or query strings.
- **Cross-Workspace Link Prevention**: `PATCH /api/v1/pages/:id` validates that every `targetPageId` in extracted `page_links` belongs to the same `workspaceId`.

## 3. CSRF, CORS & Security Headers
- **CORS**: Strict allowlist (`FRONTEND_ORIGIN`), `credentials: true`.
- **CSRF Protection**: `SameSite=Lax` cookies + custom header check (`X-Requested-With` or origin/referer validation on state-changing `POST/PATCH/PUT/DELETE` requests).
- **Security Headers (`helmet`)**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and a strict Content Security Policy (CSP) disallowing inline scripts.

## 4. Input Validation, XSS & Rate Limiting
- **Validation**: Global NestJS validation pipe (`whitelist: true`, `forbidNonWhitelisted: true`) + TipTap JSON structural & size (`<= 512 KB`) checks.
- **XSS**: Render TipTap JSON via React/ProseMirror node views (no `dangerouslySetInnerHTML`); allow only `http:` / `https:` on external link marks.
- **Rate Limiting**:
  - Stricter limits on `POST /api/v1/auth/login` and `POST /api/v1/auth/register` (`AUTH_RATE_LIMIT_MAX`, default `10` requests / `60` seconds per IP + route).
  - Global API rate limit (`API_RATE_LIMIT_MAX`, default `120` requests / `60` seconds per IP) enforced across API endpoints, excluding `GET /api/v1/health` and avoiding double-counting endpoints already governed by the stricter authentication limiter.
  - Both limiters use a bounded in-memory sliding-window store (`10,000` max entries, timer-free expired-entry pruning, and LRU eviction) and return standardized `429 RATE_LIMITED` responses.
