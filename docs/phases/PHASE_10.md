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

## 9. Exit Gate
Related-page suggestions are accurate, explainable, deterministic, and verified by tests.
