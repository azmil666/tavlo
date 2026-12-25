# Phase 09 — PostgreSQL Full-Text Search & Command Palette

**Related**: [SEARCH_AND_DISCOVERY](../engineering/SEARCH_AND_DISCOVERY.md) · [SCREEN_SPECIFICATIONS](../product/SCREEN_SPECIFICATIONS.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Implement ranked PostgreSQL Full-Text Search (`tsvector` + `ts_rank_cd` + `ts_headline`), tag/collection filtering, the dedicated `/app/search` screen, and the `Cmd/Ctrl+K` Command Palette.

## 2. Prerequisites
- **Phase 05** (`contentText` populated on save) and **Phase 08** (Tags & Collections for search filters).

## 3. Tasks
1. Implement `GET /api/v1/search?q=&tagId=&collectionId=&limit=&offset=` using `websearch_to_tsquery('english', $q)`, `ts_rank_cd`, and `ts_headline`.
2. Ensure safe snippet rendering in React (parse `<mark>` markers cleanly without `dangerouslySetInnerHTML` on unescaped user text).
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

## 9. Exit Gate
Search ranking, filters, snippet safety, and `Cmd/Ctrl+K` E2E tests pass.
