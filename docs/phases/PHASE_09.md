# Phase 09 — PostgreSQL Full-Text Search & Command Palette

**Related**: [SEARCH_AND_DISCOVERY](../engineering/SEARCH_AND_DISCOVERY.md) · [SCREEN_SPECIFICATIONS](../product/SCREEN_SPECIFICATIONS.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Implement ranked PostgreSQL Full-Text Search (`tsvector` + `ts_rank_cd` + `ts_headline`), tag/collection filtering, the dedicated `/app/search` screen, and the `Cmd/Ctrl+K` Command Palette.

## 2. Prerequisites
- **Phase 05** (`contentText` populated on save) and **Phase 08** (Tags & Collections for search filters).

## 3. Tasks
1. Implement `GET /api/v1/search?q=&tagId=&collectionId=&limit=&offset=` using `websearch_to_tsquery('english', $q)`, `ts_rank_cd`, and `ts_headline`.
2. Ensure safe snippet rendering in React (parse `\u0001` / `\u0002` control-sentinel markers cleanly without `dangerouslySetInnerHTML` on unescaped user text).
3. Build `Cmd/Ctrl+K` Command Palette modal with debounced search, recent pages on empty query, keyboard `Up`/`Down`/`Enter`/`Esc` navigation.
4. Build `/app/search` page with query input, Tag filter, Collection filter, pagination, and empty/no-results states.

## 4. Deliverables
- `DiscoveryModule` search endpoint.
- Global `Cmd/Ctrl+K` Command Palette & `/app/search` page.

## 5. Acceptance Criteria
- Title matches rank higher than body-only matches.
- Soft-deleted pages (`deletedAt != null`) are excluded from search results.
- Special characters in search queries never cause PostgreSQL syntax errors.
- `Cmd/Ctrl+K` opens from anywhere in `/app/*` and navigates on `Enter`.

## 6. Tests
- Integration: ranking (title vs. body), English stemming, tag/collection filters, deleted exclusion, SQL injection/syntax safety.
- E2E: press `Cmd/Ctrl+K` -> search keyword -> press `Enter` -> verify navigation to matching page.

## 7. Risks & Mitigations
- *Risk*: `ts_headline` can be slow on very large result sets.
- *Mitigation*: Paginate first (limit `20`) in a CTE/subquery, then compute `ts_headline` only on the returned page of results.

## 8. Non-Goals
- No vector/semantic search or AI Q&A.

## 9. Exit Gate & Implementation Status
- **Milestone 1 (PostgreSQL Full-Text Search API) — Completed and verified**:
  - Implemented `DiscoveryModule` (`DiscoveryController`, `DiscoveryService`, `SearchQueryDto`) with `GET /api/v1/search?q=&tagId=&collectionId=&limit=&offset=`.
  - Uses parameterized `websearch_to_tsquery('english', $q)`, `ts_rank_cd` over existing weighted `search_vector` (`A` title, `B` content), CTE pagination before `ts_headline`, `\u0001`/`\u0002` control sentinels stripped via `translate`, workspace-scoped `tagId`/`collectionId` ownership validation (`404`), and empty-query recent active pages (`updatedAt DESC, id ASC`).
  - PostgreSQL integration tests in `apps/api/test/discovery.integration.spec.ts` verified.
- **Milestone 2 (Search Infrastructure & Safe Snippet Rendering) — Completed and verified**:
  - Added `SearchResultTagDto`, `SearchResultDto`, and `SearchResponse` to `packages/shared/src/index.ts`.
  - Implemented `searchPages` (`discoveryApi.ts`), `parseSearchSnippet` (`snippetParser.ts`), and `SearchResultItem.tsx` without `dangerouslySetInnerHTML`.
- **Milestone 3 (Dedicated Search Page) — Completed and verified**:
  - Implemented `/app/search` (`SearchPage.tsx`) inside `<ProtectedRoute />` with 300ms debounced search, `AbortController` cancellation, Tag & Collection filters (flushing pending query input on filter change), pagination (`limit=20`), URL query synchronization, and live-region announcements.
- **Milestone 4 (Global Command Palette) — Completed and verified**:
  - Implemented `CommandPaletteProvider` and `CommandPalette` (`CommandPalette.tsx`) in `ProtectedRoute` (`AuthGuards.tsx`) with `Cmd/Ctrl+K` global shortcut (ignored in editable controls), `250ms` debounced search, recent pages on empty query, `ArrowUp`/`ArrowDown`/`Enter`/`Escape` keyboard navigation (flushing pending debounce on `Enter`), `Tab`/`Shift+Tab` focus trap, focus restoration, and `/app/search` link.
  - Wired sidebar `Search workspace… ⌘K` button in `WorkspaceShellPage.tsx`.
- **Phase 09 Full Verification — Passed (Exit Gate Satisfied)**:
  - `@tavlo/shared` unit tests: 1 file, 1 test passed.
  - `@tavlo/api` unit tests: 6 suites, 20 tests passed.
  - `@tavlo/web` unit tests: 19 files, 56 tests passed.
  - PostgreSQL 16 integration tests (`test:integration`): 7 suites, 32 tests passed.
  - Playwright E2E (`pnpm test:e2e`): 26 passed (including `phase09.search.spec.ts` and `phase09.palette.spec.ts` with Axe and `375px`/`1440px` checks).
  - `pnpm build`, `pnpm typecheck`, `pnpm lint` (0 errors), and `pnpm format:check`: passed.
