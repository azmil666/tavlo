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
| **DEC-009** | **Proposed Stack: React + Vite + Tailwind + TipTap + NestJS + PostgreSQL + Prisma** | Proposed (Baseline) | Specified as the target stack for documentation and Phase 00 bootstrap; no packages installed yet. |
