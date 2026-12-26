# Architectural & Product Decisions — Tavlo

**Related**: [OPEN_QUESTIONS](./OPEN_QUESTIONS.md) · [ARCHITECTURE](../engineering/ARCHITECTURE.md) · [PRD](../product/PRD.md)

This log tracks **Approved** and **Proposed** decisions. Items that remain unresolved are tracked as `OPEN` in [OPEN_QUESTIONS.md](./OPEN_QUESTIONS.md).

---

| ID | Decision | Status | Rationale |
| :--- | :--- | :--- | :--- |
| **DEC-001** | **English-first PKM; no Japanese localization in MVP** | Approved | Product spec defines English-first UI and PostgreSQL `'english'` FTS stemming; Japanese influence is purely visual/editorial. |
| **DEC-002** | **1 personal workspace per user in MVP** | Approved | Keeps authorization simple (`workspace.ownerId === user.id`) and avoids premature team-sharing complexity. |
| **DEC-003** | **Canonical TipTap JSON (`JSONB`) + derived `contentText` & `PageLink` on save** | Approved | Prevents drift between editor content, backlinks, local graph, and full-text search. |
| **DEC-004** | **Stable internal links by `targetPageId` (UUID)** | Approved | Ensures page renames and tree moves never break internal links or backlinks. |
| **DEC-005** | **Server-managed sessions with `HttpOnly` cookies** | Approved | Mitigates XSS token theft compared to `localStorage` JWTs; supports instant server-side revocation on logout. |
| **DEC-006** | **PostgreSQL FTS (`tsvector` + GIN) for MVP search** | Approved | Zero extra search infrastructure; supports weighted title/body ranking and `ts_headline` snippets. |
| **DEC-007** | **Explainable rule-based related-page suggestions** | Approved | Delivers transparent discovery (`reasons[]`) without AI/LLM or vector search dependencies. |
| **DEC-008** | **S3-compatible object storage deferred until attachments** | Approved | File/image attachments are post-MVP; avoids unused storage provisioning in MVP. |
| **DEC-009** | **Approved Stack: React + TypeScript + Vite + Tailwind CSS + TipTap + NestJS + PostgreSQL 16 (Docker Compose) + Prisma** | Approved (Phase 01) | Core web, API, styling, and database stack approved for Phase 01+ implementation. |
| **DEC-010** | **Monorepo Package Manager: `pnpm` workspaces** | Approved (Phase 01) | Resolves `OQ-003`; strict dependency isolation across `apps/web`, `apps/api`, `packages/shared`, and `e2e`. |
| **DEC-011** | **Testing Stack: Vitest (`web`/`shared`), Jest (`api`), Playwright (`e2e`)** | Approved (Phase 01) | Resolves `OQ-004`; fast Vite-native unit tests for frontend/shared, native NestJS DI support with Jest, and Playwright + Axe for E2E. |
| **DEC-012** | **Documentation Baseline (`OQ-001`)** | Approved (Phase 01) | Current documentation + GoShuin visual reference is the accepted implementation baseline; original external report remains unverified and is not invented. |
| **DEC-013** | **Session Lifetime Policy (`OQ-005`)** | Approved (Phase 03) | 14-day sliding inactivity timeout (`expiresAt`) capped at 30-day absolute lifetime from `createdAt`; expired sessions are rejected and revoked; cookie expiration stays synchronized. |
| **DEC-014** | **Registration Starter Page (`OQ-007`)** | Approved (Phase 03) | Registration atomically creates 1 User, 1 Personal Workspace, and 1 editable `"Welcome to Tavlo"` page (no extra sample pages, tags, collections, or demo content). |
| **DEC-015** | **Page Nesting Depth Cap (`OQ-006`)** | Approved (Phase 04) | Maximum page nesting depth is 10 levels (root = depth 1). Both `create` and `move` (validating entire moved subtree) reject >10 depth with `400 VALIDATION_ERROR`. Revision retention remains `OPEN` for Phase 11. |
| **DEC-016** | **Recursive Soft-Delete & Subtree Restore** | Approved (Phase 04) | `DELETE /pages/:id` recursively soft-deletes the active subtree with a shared `deletedAt` timestamp while preserving `parentPageId`. `POST /pages/:id/restore` restores the page and descendants sharing its `deletedAt` (excluding previously trashed descendants), promoting to root (`parentPageId = null`) if the original parent remains deleted/unavailable. |
| **DEC-017** | **Recursive Permanent Deletion** | Approved (Phase 04) | `DELETE /pages/:id/permanent` verifies the target and all descendants are already soft-deleted (rejecting active descendants with `400 VALIDATION_ERROR`) and permanently deletes the subtree in one transaction. |
| **DEC-018** | **Local Graph Library: Cytoscape.js (`OQ-002`)** | Approved (Phase 07 M0) | Selected **Cytoscape.js** over React Flow after a 40-node, 60-edge, 2-hop prototype benchmark. Cytoscape.js includes built-in `concentric` and `cose` layouts, renders compact circular nodes cleanly in a `320px` Context Panel, and fits read-only knowledge exploration without workflow-editor overhead. Load via `React.lazy` to avoid impacting initial bundle size, and pair with the synchronized accessible **Connections List**. |
| **DEC-019** | **Revision Retention & Snapshot Policy (`OQ-006`)** | Approved (Phase 11 M0) | Finalized per-page revision policy: (1) max `1` `auto` revision per `5` minutes when `title` or `contentJson` actually changes; (2) hard cap of `50` revisions per page across all reasons (`auto`, `manual`, `pre_restore`), with no age-based expiry; (3) prune oldest `auto` revisions first, then oldest remaining revisions if `manual`/`pre_restore` still exceed `50`; (4) `manual` checkpoints always create a revision immediately; (5) `restore` always records a `pre_restore` snapshot before overwriting and enforces `expectedVersion`. |
