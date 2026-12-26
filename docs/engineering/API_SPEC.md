# REST API Specification — Tavlo MVP

**Related**: [ARCHITECTURE](./ARCHITECTURE.md) · [DATABASE_DESIGN](./DATABASE_DESIGN.md) · [SECURITY](./SECURITY.md)

---

## 1. Conventions
- **Base Path**: `/api/v1`
- **Content-Type**: `application/json`
- **Authentication**: `HttpOnly` session cookie (`tavlo_session`). Unauthenticated calls to protected routes return `401`.
- **Standard Error Envelope**:
```json
{
  "error": {
    "code": "VALIDATION_ERROR | UNAUTHORIZED | FORBIDDEN | NOT_FOUND | CONFLICT | RATE_LIMITED | INTERNAL_ERROR",
    "message": "Human-readable explanation",
    "details": []
  }
}
```

---

## 2. Endpoints by Module

### Health
- `GET /api/v1/health` (Public) -> `{ "status": "ok", "db": "connected" }`

### Auth (`/api/v1/auth`)
- `POST /api/v1/auth/register` — Body: `{ email, password, displayName? }` -> `201 { user, workspace }` + sets session cookie.
- `POST /api/v1/auth/login` — Body: `{ email, password }` -> `200 { user, workspace }` + sets session cookie.
- `POST /api/v1/auth/logout` — Clears session in DB & cookie -> `204`.
- `GET /api/v1/auth/me` — Returns `{ user, workspace }` or `401`.
- `PATCH /api/v1/auth/me` — Body: `{ displayName?, currentPassword?, newPassword? }` -> `200 { user }`.

### Workspace (`/api/v1/workspace`)
- `GET /api/v1/workspace` -> `200 { id, name, createdAt }`
- `PATCH /api/v1/workspace` — Body: `{ name }` -> `200 { id, name, updatedAt }`

### Pages (`/api/v1/pages`)
- `GET /api/v1/pages/tree?includeArchived=false` -> Nested or flat-with-`parentPageId` list of active pages (`id`, `parentPageId`, `sortOrder`, `title`, `isArchived`, `updatedAt`).
- `GET /api/v1/pages/trash` -> Soft-deleted pages (`id`, `title`, `deletedAt`).
- `POST /api/v1/pages` — Body: `{ title?, parentPageId?, contentJson? }` -> `201 { page }`.
- `GET /api/v1/pages/:id` -> `200 { page, tags, collections }` (excludes `deletedAt != null` unless `?includeDeleted=true` for trash preview).
- `PATCH /api/v1/pages/:id` — Body: `{ title?, contentJson?, expectedVersion, isArchived? }` -> `200 { page }` or `409 CONFLICT`. (Atomically extracts `contentText`, syncs `page_links`, and optionally creates throttled auto-revision).
- `POST /api/v1/pages/:id/move` — Body: `{ parentPageId: string | null, sortOrder: number }` -> `200 { page }` (rejects cycles with `400 VALIDATION_ERROR`).
- `DELETE /api/v1/pages/:id` — Recursively soft-deletes the page and active descendants in one transaction (shared `deletedAt`, preserving `parentPageId`) -> `204`.
- `POST /api/v1/pages/:id/restore` — Restores the page and descendants deleted with it (promoting to `parentPageId = null` if original parent is still deleted/unavailable) -> `200 { page }`.
- `DELETE /api/v1/pages/:id/permanent` — Verifies target and all descendants are soft-deleted (`400 VALIDATION_ERROR` if any active descendant) and permanently deletes the subtree in one transaction -> `204`.

### Links & Graph (`/api/v1/pages/:id/...`)
- `GET /api/v1/pages/:id/backlinks` -> `200 { backlinks: [{ sourcePageId, sourceTitle, contextSnippet, updatedAt }] }`
- `GET /api/v1/pages/:id/graph?depth=1` (`depth` clamped to `1 | 2`) -> `200 { centerPageId, nodes: [{ id, title, isCenter, hop }], edges: [{ source, target }] }`

### Tags (`/api/v1/tags`)
- `GET /api/v1/tags` -> `200 { tags: [{ id, name, pageCount, createdAt }] }` (`pageCount` reflects active non-deleted pages).
- `POST /api/v1/tags` — Body: `{ name }` -> `201 { tag }` (`409 CONFLICT` on case-insensitive duplicate within workspace).
- `DELETE /api/v1/tags/:id` -> `204` (deletes tag & `page_tags` associations without deleting pages).
- `PUT /api/v1/pages/:id/tags` — Body: `{ tagIds: string[] }` -> `200 { tags: [{ id, name }] }` (transactionally replaces page tags; deduplicates `tagIds`; `[]` removes all tags; returns `404` if page or any tag is outside workspace).
- `GET /api/v1/tags/:id/pages` -> `200 { tag: { id, name }, pages: [{ id, title, updatedAt }] }` (active non-deleted pages only).

### Collections (`/api/v1/collections`)
- `GET /api/v1/collections` -> `200 { collections: [{ id, name, description, pageCount, createdAt, updatedAt }] }` (`pageCount` reflects active non-deleted pages).
- `POST /api/v1/collections` — Body: `{ name, description? }` -> `201 { collection }` (`409 CONFLICT` on case-insensitive duplicate).
- `GET /api/v1/collections/:id` -> `200 { collection, pages: [{ id, title, sortOrder, updatedAt }] }` (active non-deleted pages ordered by `sortOrder`).
- `PATCH /api/v1/collections/:id` — Body: `{ name?, description? }` -> `200 { collection }` (`409 CONFLICT` on case-insensitive duplicate name).
- `DELETE /api/v1/collections/:id` -> `204` (deletes collection & `collection_pages` associations without deleting member pages).
- `POST /api/v1/collections/:id/pages` — Body: `{ pageId }` -> `201 { collectionId, pageId, sortOrder }` (`409 CONFLICT` if already in collection; `404` if collection or active page is outside workspace).
- `DELETE /api/v1/collections/:id/pages/:pageId` -> `204` (`404` if collection or association not found).

### Search & Discovery (`/api/v1/search`, `/api/v1/pages/:id/related`)
- `GET /api/v1/search?q=&tagId=&collectionId=&limit=20&offset=0` -> `200 { results: [{ id, title, snippet, rank, updatedAt, tags: [{ id, name }] }], total, limit, offset }`
  - `limit`: integer `1..100` (default `20`); `offset`: integer `>= 0` (default `0`).
  - Empty or whitespace-only `q` returns recently updated active pages (`rank: 0`, `snippet: ""`) without invoking `websearch_to_tsquery`.
  - Non-empty `q` ranks via `ts_rank_cd` and generates `\u0001...\u0002` delimited snippets via `ts_headline` after CTE pagination.
  - Returns `400 VALIDATION_ERROR` for invalid UUIDs or out-of-range pagination; `404 NOT_FOUND` if `tagId` or `collectionId` does not exist in the authenticated workspace.
- `GET /api/v1/pages/:id/related?limit=6` -> `200 { suggestions: [{ pageId, title, score, reasons: string[] }] }` (`limit` `1..20`, `score >= 2`, sorted by `score DESC, signalCount DESC, updatedAt DESC, pageId ASC`; `404` if `:id` is missing, trashed, or outside the workspace).

### Revisions (`/api/v1/pages/:id/revisions`)
- `GET /api/v1/pages/:id/revisions` -> `200 { revisions: [{ id, title, reason, createdAt }] }`
- `GET /api/v1/pages/:id/revisions/:revisionId` -> `200 { revision: { id, title, contentJson, reason, createdAt } }`
- `POST /api/v1/pages/:id/revisions` — Creates manual checkpoint -> `201 { revision }`
- `POST /api/v1/pages/:id/revisions/:revisionId/restore` -> `200 { page }`
