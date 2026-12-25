# Phase 08 — Tags, Collections & Organization

**Related**: [PRD](../product/PRD.md) · [DATABASE_DESIGN](../engineering/DATABASE_DESIGN.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Implement workspace-scoped Tags and Collections CRUD, page tagging/collection assignment UI, and browseable Collection/Tag views (`/app/collections`, `/app/collections/:id`, `/app/tags/:id`).

## 2. Prerequisites
- **Phase 04** (Workspace & Pages CRUD).

## 3. Tasks
1. Implement `TaxonomyModule` backend endpoints for Tags (`GET/POST /tags`, `DELETE /tags/:id`, `PUT /pages/:id/tags`, `GET /tags/:id/pages`) and Collections (`GET/POST/PATCH/DELETE /collections`, `POST/DELETE /collections/:id/pages`).
2. Enforce case-insensitive uniqueness per workspace (`409 CONFLICT` on duplicate names) and owner-only isolation.
3. Build Tag combobox & chips in the Page Metadata Strip (create inline or select existing).
4. Build Collection picker in Page Metadata Strip + `/app/collections`, `/app/collections/:id`, and `/app/tags/:id` screens.
5. Add Tags & Collections shortcuts to the Left Sidebar.

## 4. Deliverables
- `TaxonomyModule` APIs.
- Page metadata tagging/collection UI + Sidebar links + Browse views.

## 5. Acceptance Criteria
- Pages can belong to multiple tags and multiple collections simultaneously.
- Deleting a tag or collection never deletes member pages.
- Duplicate tag/collection names (case-insensitive) return `409 CONFLICT`.

## 6. Tests
- Integration: tag/collection CRUD, case-insensitive uniqueness, page association, IDOR isolation.
- E2E: create tag & collection -> assign to page -> browse `/app/collections/:id` and `/app/tags/:id`.

## 7. Risks & Mitigations
- *Risk*: Sidebar clutter if user creates dozens of tags.
- *Mitigation*: Collapse sidebar tag list by default or show top/pinned with scrollable container.

## 8. Non-Goals
- No nested tag hierarchies or Notion-style collection database views.

## 9. Exit Gate & Implementation Status
- **Milestone 1 (Backend) — Completed and verified**:
  - `TaxonomyModule` (`TagsController`, `PageTagsController`, `CollectionsController`, `TaxonomyService`, `taxonomy.dto.ts`) registered in `AppModule`.
  - Tags APIs (`GET/POST /api/v1/tags`, `DELETE /api/v1/tags/:id`, `PUT /api/v1/pages/:id/tags` with transactional replacement, `tagIds` deduplication, and `[]` clear, `GET /api/v1/tags/:id/pages` excluding soft-deleted pages).
  - Collections APIs (`GET/POST /api/v1/collections`, `GET/PATCH/DELETE /api/v1/collections/:id`, `POST /api/v1/collections/:id/pages` with `409` duplicate guard, `DELETE /api/v1/collections/:id/pages/:pageId`).
  - `PagesService.getPageById` updated to return assigned `tags` and `collections`.
  - PostgreSQL integration tests added in `apps/api/test/taxonomy.integration.spec.ts`.
- **Milestone 2 (Page Metadata UI) — Completed and verified**:
  - Added `taxonomyApi.ts` and `PageMetadataStrip.tsx` (tag chips, filterable tag combobox with inline `Create "<query>"`, collection picker, `409` conflict handling, `Escape` dismissal, and page-switch stale-response guards) integrated into `WorkspaceShellPage.tsx`.
  - Unit tests (`PageMetadataStrip.test.tsx`) and Playwright E2E (`phase08.metadata.spec.ts`) verified.
- **Milestone 3 (Browse Views & Sidebar Navigation) — Completed and verified**:
  - Implemented `CollectionsIndexPage.tsx` (`/app/collections`), `CollectionDetailPage.tsx` (`/app/collections/:id`), and `TagDetailPage.tsx` (`/app/tags/:id`) inside `<ProtectedRoute />`.
  - Integrated Collections shortcut + scrollable list and collapsed-by-default Tags section into `WorkspaceShellPage.tsx` left sidebar.
  - Unit tests (`TaxonomyBrowsePages.test.tsx`) and Playwright E2E (`phase08.browse.spec.ts`) verified.
- **Milestone 4 (Final Phase 08 Verification) — Completed and verified**:
  - Added immediate sidebar taxonomy count refresh on page soft-deletion in `apps/web/src/features/workspace/WorkspaceShellPage.tsx`.
  - Expanded PostgreSQL integration coverage in `apps/api/test/taxonomy.integration.spec.ts` (whitespace trimming, empty/whitespace-only name `400` validation, trash/restore for tags & collections, permanent deletion cascade, and double-delete `404`).
  - Added Playwright acceptance test `e2e/tests/phase08.acceptance.spec.ts` verifying multi-tag/multi-collection workflows, independent deletion, reload persistence, and trash/restore behavior.
  - Verified full regression suite: `pnpm build`, `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `@tavlo/web` unit tests (14 files, 33 tests passed), `test:integration` (6 suites, 26 tests passed), and `pnpm test:e2e` (23 passed).
  - Known limitations: None. Phase 08 exit gate is satisfied.
