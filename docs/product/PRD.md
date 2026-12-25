# Product Requirements Document (PRD) — Tavlo MVP

**Related**: [PRODUCT_BRIEF](./PRODUCT_BRIEF.md) · [SCREEN_SPECIFICATIONS](./SCREEN_SPECIFICATIONS.md) · [API_SPEC](../engineering/API_SPEC.md) · [DATABASE_DESIGN](../engineering/DATABASE_DESIGN.md)

---

## 1. Conventions
Every MVP feature specifies:
- **Purpose** & **User Behaviour**
- **UI States** (Default, Loading, Empty, Error)
- **Data & API Responsibilities**
- **Validation & Security**
- **Acceptance Criteria** & **Tests**

Features marked **DEFERRED** are excluded from MVP APIs, schemas, and UI.

---

## 2. Feature Specifications

### F-01: Authentication & Personal Workspace Provisioning
- **Purpose**: Allow an individual user to create an account, sign in securely, and land in their own isolated personal workspace.
- **User Behaviour**:
  - User registers with email, password, and optional display name.
  - Upon registration, the backend atomically creates `User` + 1 personal `Workspace` (+ optional starter welcome page).
  - User logs in with email + password; receives an `HttpOnly` session cookie.
  - User can log out (invalidating server-side session) and view/update basic profile (`displayName`).
- **UI States**:
  - *Default*: Clean editorial auth card (`/login`, `/register`) with inline validation.
  - *Loading*: Disabled submit button with spinner (`Signing in…`).
  - *Error*: Generic invalid-credentials message (`Invalid email or password`) to prevent account enumeration; field-level validation for email format and password rules.
- **Data Involved**: `User`, `Session`, `Workspace`.
- **API Responsibilities**: `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`.
- **Validation & Security**: Email normalized (trimmed, lowercase); password >= 10 chars (Argon2id or bcrypt hash); rate-limited auth endpoints; `HttpOnly`, `SameSite=Lax`, `Secure` (prod) cookie.
- **Acceptance Criteria**:
  1. Registering creates exactly 1 `User` and 1 `Workspace` owned by that user.
  2. Unauthenticated requests to `/api/v1/workspace/*` or `/api/v1/pages/*` return `401`.
  3. Logging out invalidates the session token in the database and clears the cookie.
- **Tests**: Unit (password hashing, DTO validation), Integration (register/login/logout/me, 401 guard), E2E (register -> land in workspace -> reload persists session -> logout).

### F-02: Nested Pages & Sidebar Tree
- **Purpose**: Organize personal notes in a clean, collapsible hierarchy.
- **User Behaviour**:
  - Create root pages or child pages under any existing non-deleted page.
  - Rename pages inline or from the editor title.
  - Move/reparent or reorder pages within the workspace tree.
  - Soft-delete (move to Trash) or archive pages; restore from Trash or permanently delete.
- **UI States**:
  - *Loading*: Skeleton tree rows on initial workspace load.
  - *Empty*: Friendly "Create your first page" prompt with primary CTA.
  - *Error*: Inline toast + revert optimistic tree move if API rejects (e.g., cycle or conflict).
- **Data Involved**: `Page` (`id`, `workspaceId`, `parentPageId`, `sortOrder`, `title`, `isArchived`, `deletedAt`).
- **API Responsibilities**: `GET /api/v1/pages/tree`, `POST /api/v1/pages`, `GET /api/v1/pages/:id`, `PATCH /api/v1/pages/:id`, `POST /api/v1/pages/:id/move`, `DELETE /api/v1/pages/:id`, `POST /api/v1/pages/:id/restore`.
- **Validation & Security**: Owner check (`workspaceId` belongs to `user.id`); prevent reparenting a page into itself or its own descendant (cycle check); cap nesting depth (e.g., max 10 levels, configurable — see `OPEN_QUESTIONS.md`).
- **Acceptance Criteria**:
  1. Moving a page to a descendant returns `400 VALIDATION_ERROR` and leaves tree unchanged.
  2. Soft-deleted pages disappear from active tree and appear in Trash.
  3. Restoring a page whose parent was deleted restores it to root (`parentPageId = null`).
- **Tests**: Unit (cycle detection), Integration (CRUD, move, soft-delete, restore, IDOR check), E2E (create nested page, rename, move, delete, restore).

### F-03: Structured Rich-Text Editor & Reliable Autosave
- **Purpose**: Provide a calm, responsive writing surface that never silently drops user edits.
- **User Behaviour**:
  - Edit page title and structured body blocks (paragraphs, headings H1–H3, bullet/ordered/task lists, blockquote, code block, inline code, bold/italic/strike, horizontal rule, internal link).
  - Changes autosave automatically after a short debounce (e.g., 800ms–1200ms) and flush on blur/navigation (`beforeunload` warning if dirty).
  - Visible save status indicator (`Saved`, `Saving…`, `Unsaved changes`, `Save failed — Retry`).
- **UI States**:
  - *Loading*: Page header & editor skeleton while fetching `GET /api/v1/pages/:id`.
  - *Empty*: Placeholder `"Start writing, or type [[ to link a page…"`.
  - *Error*: Non-blocking error banner with manual `Retry` button; `409 Conflict` prompt if `version` mismatch occurs across tabs.
- **Data Involved**: `Page.title`, `Page.contentJson`, `Page.contentText`, `Page.version`, `Page.updatedAt`.
- **API Responsibilities**: `PATCH /api/v1/pages/:id` with optimistic concurrency (`expectedVersion`).
- **Validation & Security**: Validate TipTap JSON structure/size limit on backend; sanitize any HTML rendering if ever used (prefer TipTap JSON rendering only); never execute raw HTML.
- **Acceptance Criteria**:
  1. Typing and waiting for debounce persists `contentJson` and `contentText` and increments `version`.
  2. Reloading the browser displays the exact saved title and structured blocks.
  3. Stale `expectedVersion` returns `409 CONFLICT` without overwriting newer data.
- **Tests**: Unit (JSON-to-text extractor, schema validator), Integration (autosave + version conflict), E2E (write formatted blocks, reload, verify persistence).

### F-04: Internal Links & Backlinks
- **Purpose**: Connect ideas across pages with links that never break when a page is renamed.
- **User Behaviour**:
  - Type `[[` (or use link button/shortcut) to open an inline page-search popover.
  - Select an existing page to insert an `internalLink` node storing `targetPageId`, or choose `Create "<query>"` to create and link a new page immediately.
  - Clicking an internal link navigates to `targetPageId`.
  - View the **Backlinks** panel on any page to see all active pages linking to it, with a text snippet of where the link appears.
- **UI States**:
  - *Empty (Backlinks)*: `"No pages link here yet."`
  - *Broken/Deleted Target*: Link pill renders muted with `(Deleted)` indicator; clicking offers restore/remove or shows not-found notice.
- **Data Involved**: `PageLink` (`sourcePageId`, `targetPageId`, `contextSnippet`).
- **API Responsibilities**: Link extraction runs inside the `PATCH /api/v1/pages/:id` transaction; `GET /api/v1/pages/:id/backlinks`.
- **Validation & Security**: Only link to pages within the same `workspaceId`; ignore self-links or deduplicate `(sourcePageId, targetPageId)` cleanly.
- **Acceptance Criteria**:
  1. Renaming target page B updates the displayed title of links to B and preserves the backlink from A to B.
  2. Removing the link from A and saving removes A from B's backlinks.
  3. Deleted source pages do not appear in active backlinks.
- **Tests**: Unit (TipTap link extractor), Integration (backlink sync on create/update/delete), E2E (`[[` link creation, rename target, verify backlink).

### F-05: Local Knowledge Graph Exploration
- **Purpose**: Visually explore immediate and 2-hop connections around a page to spot clusters and bridge notes.
- **User Behaviour**:
  - Open the Local Graph view/drawer from any page.
  - Toggle depth between `1 hop` (direct links + backlinks) and `2 hops`.
  - Hover a node to highlight its edges; click a node to navigate to that page (or re-center graph).
  - Use an accessible keyboard/list view of connected nodes alongside the canvas.
- **UI States**:
  - *Loading*: Centered subtle spinner in graph canvas.
  - *Empty*: `"This page has no connections yet. Type [[ in the editor to link another page."`
  - *Error*: Retry button if graph payload fails to load.
- **Data Involved**: `Page` (nodes: `id`, `title`, `tags`), `PageLink` (edges: `sourcePageId`, `targetPageId`).
- **API Responsibilities**: `GET /api/v1/pages/:id/graph?depth=1|2`.
- **Validation & Security**: Clamp `depth` to `{1, 2}`; cap max nodes (e.g., 100) to prevent rendering/query blowup; enforce workspace ownership.
- **Acceptance Criteria**:
  1. Depth 1 returns the center page and all directly linked/backlinked non-deleted pages.
  2. Depth 2 includes neighbors-of-neighbors within node cap.
  3. Clicking a node navigates to `/app/pages/:id`.
- **Tests**: Unit (BFS/neighborhood builder), Integration (depth 1 & 2, deleted page exclusion), E2E (open graph, toggle depth, click node).

### F-06: Tags & Collections
- **Purpose**: Provide flat, multi-dimensional organization alongside the nested page tree.
- **User Behaviour**:
  - Add/remove tags on a page (create new tag inline or pick existing).
  - Create named Collections (e.g., "Reading Notes", "Q4 Architecture") and add/remove pages to/from collections.
  - Browse all pages matching a tag or belonging to a collection.
- **UI States**:
  - *Empty*: `"No tags yet"` / `"No pages in this collection"`.
  - *Error*: Duplicate tag/collection name validation (`409 CONFLICT` or inline message).
- **Data Involved**: `Tag`, `PageTag`, `Collection`, `CollectionPage`.
- **API Responsibilities**: `GET/POST /api/v1/tags`, `DELETE /api/v1/tags/:id`, `PUT /api/v1/pages/:id/tags`, `GET/POST/PATCH/DELETE /api/v1/collections`, `POST/DELETE /api/v1/collections/:id/pages/:pageId`.
- **Validation & Security**: Unique tag name (case-insensitive) per workspace; unique collection name per workspace; owner-only access.
- **Acceptance Criteria**:
  1. A page can belong to multiple tags and multiple collections simultaneously.
  2. Deleting a tag or collection does not delete its pages.
- **Tests**: Integration (tag/collection CRUD, uniqueness, cascade cleanup), E2E (tag a page, filter by tag, add to collection).

### F-07: PostgreSQL Full-Text Search & Command Palette
- **Purpose**: Quickly find any page by title or body content and jump anywhere via keyboard.
- **User Behaviour**:
  - Press `Cmd/Ctrl+K` anywhere in the workspace to open the Command Palette / Quick Switcher.
  - Type a query to see ranked matching pages with highlighted snippets (`ts_headline`).
  - Filter search results by Tag and/or Collection on the dedicated Search page (`/app/search`).
- **UI States**:
  - *Empty Query*: Show recently updated pages.
  - *No Results*: `"No pages matched '<query>'. Try fewer keywords or clear filters."`
  - *Loading*: Subtle inline loading indicator while debounced query runs.
- **Data Involved**: `Page.searchVector` (`tsvector`), `Page.title`, `Page.contentText`, `PageTag`, `CollectionPage`.
- **API Responsibilities**: `GET /api/v1/search?q=...&tagId=...&collectionId=...&limit=...&offset=...`.
- **Validation & Security**: Parameterized Prisma/SQL queries only (no SQL injection); exclude `deletedAt IS NOT NULL`; enforce `workspaceId`.
- **Acceptance Criteria**:
  1. Title matches rank higher than body-only matches.
  2. Soft-deleted pages are excluded by default.
  3. Snippets highlight matched terms safely (escaped HTML or structured markers).
- **Tests**: Integration (ranking, stemming, tag/collection filters, deleted exclusion), E2E (`Cmd+K` search and navigate).

### F-08: Explainable Rule-Based Related-Page Suggestions
- **Purpose**: Surface non-obvious connections without opaque AI black boxes.
- **User Behaviour**:
  - View the **Related Pages** section in the page inspector/context panel.
  - Each suggested page displays a score-ordered list with human-readable reasons (e.g., `"Shares 2 tags: design, typography"`, `"Co-linked via Architecture Overview"`, `"Shared collection: Reading"`).
  - Click a suggestion to open it, or click `Link` to insert an internal link / `Dismiss` to hide it for the session.
- **UI States**:
  - *Empty*: `"Add tags, collections, or internal links to discover related pages."`
- **Data Involved**: `Page`, `PageTag`, `CollectionPage`, `PageLink`, `Page.searchVector`.
- **API Responsibilities**: `GET /api/v1/pages/:id/related`.
- **Validation & Security**: Exclude the current page, already-directly-linked pages (configurable), and deleted pages; strictly workspace-scoped.
- **Acceptance Criteria**:
  1. Every returned suggestion includes at least one non-empty `reasons[]` string explaining why it was suggested.
  2. Deterministic output for identical workspace state.
- **Tests**: Unit (scoring & reason generator), Integration (multi-signal ranking), E2E (verify related page appears with reason).

### F-09: Basic Page Revisions
- **Purpose**: Protect against accidental overwrites or deletions of page content.
- **User Behaviour**:
  - Open **History** from a page's menu to view a chronological list of saved snapshots.
  - Select a revision to preview its title and content read-only.
  - Click **Restore this version** to replace the current page content (which also records a snapshot of the state prior to restore).
- **UI States**:
  - *Empty*: `"No revisions recorded yet."`
- **Data Involved**: `PageRevision` (`id`, `pageId`, `title`, `contentJson`, `reason`, `createdAt`).
- **API Responsibilities**: `GET /api/v1/pages/:id/revisions`, `POST /api/v1/pages/:id/revisions` (manual checkpoint), `POST /api/v1/pages/:id/revisions/:revisionId/restore`.
- **Validation & Security**: Owner-only access; snapshot creation throttled (e.g., max 1 auto-revision per 5 minutes per page) to bound storage.
- **Acceptance Criteria**:
  1. Restoring a revision updates the active page and preserves history (non-destructive).
  2. Revision list is ordered newest-first.
- **Tests**: Integration (throttled auto-snapshot, manual snapshot, restore), E2E (edit -> checkpoint -> edit -> restore).

### F-10: Marketing Site (Public)
- **Purpose**: Introduce Tavlo's editorial PKM philosophy and guide visitors to sign up or sign in.
- **User Behaviour**:
  - Browse `/`, `/login`, `/register`.
  - Authenticated users visiting `/login` or `/register` redirect to `/app`.
- **Data Involved**: None (static/public content).
- **Acceptance Criteria**: Responsive, WCAG 2.1 AA compliant, expresses the Japanese-inspired editorial palette without copying any external brand/assets.

---

## 3. Explicitly Deferred Features (Not in MVP)
- **DEFERRED-01**: Multi-user collaboration, shared workspaces, live cursors, comments.
- **DEFERRED-02**: AI chat, AI summarization, AI auto-tagging.
- **DEFERRED-03**: Semantic / vector search.
- **DEFERRED-04**: Notion-style databases, Kanban boards, calendar/table views.
- **DEFERRED-05**: Native iOS/Android applications.
- **DEFERRED-06**: Offline multi-device sync.
- **DEFERRED-07**: File/image uploads & S3-compatible object storage.
