# Phase 10 — Explainable Rule-Based Related-Page Suggestions

**Related**: [SEARCH_AND_DISCOVERY](../engineering/SEARCH_AND_DISCOVERY.md) · [PRD](../product/PRD.md)

## 1. Scope
Implement deterministic, explainable rule-based related-page suggestions (`GET /api/v1/pages/:id/related`) combining shared tags, shared collections, 2-hop graph bridges, and FTS lexical overlap, plus the **Related Pages** panel UI.

## 2. Prerequisites
- **Phase 06** (`page_links`), **Phase 08** (Tags & Collections), and **Phase 09** (PostgreSQL FTS).

## 3. Tasks
1. Implement `RelatedPagesService` computing weighted scores across the 4 deterministic signals and generating human-readable `reasons[]` strings.
2. Exclude the current page, deleted pages, and already-directly-linked pages.
3. Implement `GET /api/v1/pages/:id/related?limit=6`.
4. Build the **Related Pages** section in the Right Context Panel showing each suggestion's title, `reasons[]` explanations, `Open` action, and `Dismiss` (session state).

## 4. Deliverables
- `GET /api/v1/pages/:id/related` endpoint.
- Explainable Related Pages UI in Context Panel.

## 5. Acceptance Criteria
- Every returned suggestion includes >= 1 accurate, human-readable `reasons[]` string.
- Output is deterministic for identical workspace state.
- Directly linked pages and trashed pages do not appear in suggestions.

## 6. Tests
- Unit: scoring weights & reason template formatting.
- Integration: multi-signal ranking (tags + collections + 2-hop bridge), exclusion of direct links & deleted pages.
- E2E: create two pages sharing tags -> open Context Panel -> verify related suggestion and reason text appear.

## 7. Risks & Mitigations
- *Risk*: Running 4 queries per page load adds latency.
- *Mitigation*: Fetch lazily when Context Panel is open or combine tag/collection/bridge CTEs efficiently; benchmark query time.

## 8. Non-Goals
- No LLM/embedding-based recommendations.

## 9. Exit Gate & Implementation Status
- **Milestone 1 (Related-Pages API & Scoring Engine) — Completed and verified**:
  - Implemented `GET /api/v1/pages/:id/related?limit=6` (`RelatedPagesController`, `RelatedPagesService`, `RelatedPagesQueryDto`, `related-pages.utils.ts`) in `DiscoveryModule`.
  - Computes deterministic rule-based scores across shared tags (`+3` first, `+1` extra, max `+6`), shared collections (`+3` first, `+1` extra, max `+6`), active 2-hop graph bridges (`+2` per distinct bridge, max `+6`), and `plainto_tsquery('english', title)` lexical overlap (`+1` weak / `+2` strong `>= 0.1`), enforcing `score >= 2` and excluding self, trashed pages, foreign workspaces, and bidirectional direct links.
  - Unit tests (`related-pages.utils.spec.ts`) and PostgreSQL 16 integration tests (`related.integration.spec.ts`, including reverse 2-hop bridges, weak lexical exclusion, and `limit` truncation) verified.
- **Milestone 2 (Related Pages UI & E2E Acceptance) — Completed and verified**:
  - Added `fetchRelatedPages` (`discoveryApi.ts`) and `RelatedPagesSection.tsx` integrated into the Right Context Panel (`WorkspaceShellPage.tsx`) with lazy loading when open, `AbortController` stale-response protection, loading/empty/error/retry states, `Open` navigation, and session-only `Dismiss` (resetting on page change and reload).
  - Unit tests (`RelatedPagesSection.test.tsx`) and Playwright E2E (`phase10.related.spec.ts` with Axe and `1440px`/`375px` checks) verified.
- **Phase 10 Full Verification — Passed (Exit Gate Satisfied)**:
  - `@tavlo/shared` unit tests: 1 file, 1 test passed.
  - `@tavlo/api` unit tests: 7 suites, 25 tests passed.
  - `@tavlo/web` unit tests: 20 files, 59 tests passed.
  - PostgreSQL 16 integration tests (`test:integration`): 8 suites, 35 tests passed.
  - Playwright E2E (`pnpm test:e2e`): 27 passed.
  - `pnpm build`, `pnpm typecheck`, `pnpm lint` (0 errors), and `pnpm format:check`: passed.
