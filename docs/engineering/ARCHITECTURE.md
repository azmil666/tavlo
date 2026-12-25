# System Architecture — Tavlo MVP

**Related**: [DATABASE_DESIGN](./DATABASE_DESIGN.md) · [API_SPEC](./API_SPEC.md) · [SECURITY](./SECURITY.md) · [REPOSITORY_STRUCTURE](./REPOSITORY_STRUCTURE.md)

---

## 1. High-Level Architecture
Tavlo uses a clean **Client-Server Monolith** architecture:
- **Frontend (`apps/web`)**: React + TypeScript + Vite SPA styled with Tailwind CSS, using TipTap for rich-text editing and Cytoscape.js or React Flow (`OPEN`) for local graph rendering.
- **Backend (`apps/api`)**: NestJS REST API (TypeScript) handling authentication, authorization, validation, TipTap link/text extraction, PostgreSQL FTS queries, rule-based suggestions, and revision snapshots.
- **Database**: PostgreSQL accessed via Prisma ORM (plus targeted parameterized `$queryRaw` for PostgreSQL `tsvector` / `ts_headline` FTS queries).

```text
[ Browser: React + Vite + TipTap ]
        │  HTTPS + HttpOnly Session Cookie
        ▼
[ NestJS REST API (/api/v1/*) ]
   ├── AuthModule (sessions, Argon2/bcrypt)
   ├── WorkspaceModule (1:1 personal workspace)
   ├── PagesModule (tree, CRUD, autosave, revisions)
   ├── LinksModule (TipTap extraction, backlinks, local graph)
   ├── TaxonomyModule (tags, collections)
   └── DiscoveryModule (PostgreSQL FTS, related-page rules)
        │  Prisma Client + Parameterized SQL
        ▼
[ PostgreSQL ]
```

---

## 2. Core Architectural Rules
1. **Single Source of Truth for Page Content**: TipTap ProseMirror JSON (`contentJson`) is canonical. Plain text (`contentText`) and outgoing links (`PageLink`) are derived server-side inside the save transaction so search, backlinks, and graph never drift from editor state.
2. **Server-Managed Sessions**: Authentication uses opaque random session tokens stored hashed in PostgreSQL (`Session` table) and transmitted via `HttpOnly`, `SameSite=Lax`, `Secure` (production) cookies. No JWTs in `localStorage`.
3. **Strict Tenant/Owner Isolation**: Every domain service accepts `userId` / `workspaceId` from the authenticated session guard—never trusting client-supplied `workspaceId` or `ownerId`.
4. **Deferred Storage**: S3-compatible object storage is **not** wired in MVP; it is reserved for post-MVP file/image attachments.

---

## 3. Request Lifecycle
1. Request arrives at NestJS -> global rate limiter & security headers (`helmet`).
2. `SessionAuthGuard` reads session cookie, hashes token, looks up non-expired `Session` + `User` + `Workspace`, and attaches `req.authContext`.
3. Controller validates DTO (`class-validator` / `zod`) -> rejects malformed payloads with `400 VALIDATION_ERROR`.
4. Service executes business logic + ownership check inside Prisma transaction where needed.
5. Global `HttpExceptionFilter` normalizes all errors to the standard JSON error envelope.
