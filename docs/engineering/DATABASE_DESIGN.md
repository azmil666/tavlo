# Database Design — Tavlo MVP

**Related**: [ARCHITECTURE](./ARCHITECTURE.md) · [API_SPEC](./API_SPEC.md) · [SEARCH_AND_DISCOVERY](./SEARCH_AND_DISCOVERY.md) · [GRAPH_AND_LINKING](./GRAPH_AND_LINKING.md)

---

## 1. Engine & ORM
- **Database**: PostgreSQL 16+
- **ORM**: Prisma (migrations managed via `prisma migrate`)
- **IDs**: UUIDv4 or CUID2 (standardize on UUID `uuid()` in PostgreSQL for clean indexing and URL safety).

---

## 2. Entity-Relationship Overview (MVP Only)
No collaboration, AI, vector/embedding, attachment, or database-view tables exist in the MVP schema.

| Table | Purpose | Key Relations |
| :--- | :--- | :--- |
| `users` | Account credentials & profile | 1:1 `workspaces`, 1:N `sessions` |
| `sessions` | Server-managed `HttpOnly` cookie sessions | N:1 `users` |
| `workspaces` | Personal workspace (1 per user in MVP) | 1:1 `users`, 1:N `pages`, `tags`, `collections` |
| `pages` | Notes, hierarchy (`parentPageId`), TipTap JSON, FTS vector | N:1 `workspaces`, self-ref `parentPageId` |
| `page_links` | Directed internal links extracted from TipTap JSON | N:1 `sourcePage` (`pages`), N:1 `targetPage` (`pages`) |
| `tags` | User-defined flat labels | N:1 `workspaces`, N:M `pages` via `page_tags` |
| `page_tags` | Join table between pages and tags | N:1 `pages`, N:1 `tags` |
| `collections` | Curated named groupings of pages | N:1 `workspaces`, N:M `pages` via `collection_pages` |
| `collection_pages` | Join table with optional ordering | N:1 `collections`, N:1 `pages` |
| `page_revisions` | Point-in-time snapshots of page title & `contentJson` | N:1 `pages` |

---

## 3. Detailed Table Definitions

### `users`
- `id`: `UUID PK`
- `email`: `VARCHAR(255) UNIQUE NOT NULL` (stored lowercased)
- `password_hash`: `TEXT NOT NULL`
- `display_name`: `VARCHAR(100) NULL`
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- `updated_at`: `TIMESTAMPTZ NOT NULL`

### `sessions`
- `id`: `UUID PK`
- `user_id`: `UUID FK -> users.id ON DELETE CASCADE`
- `token_hash`: `CHAR(64) UNIQUE NOT NULL` (SHA-256 of opaque cookie token)
- `expires_at`: `TIMESTAMPTZ NOT NULL`
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- `last_seen_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Indexes**: `(user_id)`, `(expires_at)`

### `workspaces`
- `id`: `UUID PK`
- `owner_id`: `UUID UNIQUE FK -> users.id ON DELETE CASCADE` *(enforces 1 personal workspace per user in MVP)*
- `name`: `VARCHAR(120) NOT NULL DEFAULT 'Personal Workspace'`
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- `updated_at`: `TIMESTAMPTZ NOT NULL`

### `pages`
- `id`: `UUID PK`
- `workspace_id`: `UUID FK -> workspaces.id ON DELETE CASCADE`
- `parent_page_id`: `UUID NULL FK -> pages.id ON DELETE SET NULL`
- `sort_order`: `INTEGER NOT NULL DEFAULT 0`
- `title`: `VARCHAR(300) NOT NULL DEFAULT 'Untitled'`
- `content_json`: `JSONB NOT NULL` (canonical TipTap document)
- `content_text`: `TEXT NOT NULL DEFAULT ''` (extracted plain text for FTS/snippets)
- `search_vector`: `TSVECTOR` (maintained via PostgreSQL generated column or trigger: `setweight(to_tsvector('english', coalesce(title,'')), 'A') || setweight(to_tsvector('english', coalesce(content_text,'')), 'B')`)
- `version`: `INTEGER NOT NULL DEFAULT 1` (optimistic concurrency token)
- `is_archived`: `BOOLEAN NOT NULL DEFAULT false`
- `deleted_at`: `TIMESTAMPTZ NULL` (soft-delete timestamp for Trash)
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- `updated_at`: `TIMESTAMPTZ NOT NULL`
- **Indexes**:
  - `GIN (search_vector)` for FTS
  - `(workspace_id, deleted_at, parent_page_id, sort_order)` for tree queries
  - `(workspace_id, updated_at DESC)` for recent pages

### `page_links`
- `id`: `UUID PK`
- `workspace_id`: `UUID FK -> workspaces.id ON DELETE CASCADE`
- `source_page_id`: `UUID FK -> pages.id ON DELETE CASCADE`
- `target_page_id`: `UUID FK -> pages.id ON DELETE CASCADE`
- `context_snippet`: `VARCHAR(300) NULL` (text around the link for Backlinks display)
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Constraints & Indexes**:
  - `UNIQUE (source_page_id, target_page_id)`
  - `(target_page_id)` for fast Backlinks lookup
  - `(workspace_id, source_page_id)`

### `tags` & `page_tags`
- `tags`: `id (UUID PK)`, `workspace_id (UUID FK)`, `name (VARCHAR(64) NOT NULL)`, `created_at`
  - `UNIQUE (workspace_id, lower(name))` (enforced via unique index)
- `page_tags`: `page_id (UUID FK CASCADE)`, `tag_id (UUID FK CASCADE)`, `created_at`
  - `PK (page_id, tag_id)`

### `collections` & `collection_pages`
- `collections`: `id (UUID PK)`, `workspace_id (UUID FK)`, `name (VARCHAR(120) NOT NULL)`, `description (TEXT NULL)`, `created_at`, `updated_at`
  - `UNIQUE (workspace_id, lower(name))`
- `collection_pages`: `collection_id (UUID FK CASCADE)`, `page_id (UUID FK CASCADE)`, `sort_order (INT DEFAULT 0)`, `added_at`
  - `PK (collection_id, page_id)`

### `page_revisions`
- `id`: `UUID PK`
- `page_id`: `UUID FK -> pages.id ON DELETE CASCADE`
- `title`: `VARCHAR(300) NOT NULL`
- `content_json`: `JSONB NOT NULL`
- `reason`: `VARCHAR(32) NOT NULL` (`'auto' | 'manual' | 'pre_restore'`)
- `created_at`: `TIMESTAMPTZ NOT NULL DEFAULT now()`
- **Indexes**: `(page_id, created_at DESC)`
