# Phase 06 — Internal Linking & Backlinks

**Related**: [GRAPH_AND_LINKING](../engineering/GRAPH_AND_LINKING.md) · [EDITOR_SPEC](../engineering/EDITOR_SPEC.md) · [PRD](../product/PRD.md)

## 1. Scope
Implement stable `[[` internal links (`internalLink` TipTap node storing `targetPageId`), server-side `page_links` extraction on save, and the Backlinks panel in the Context Panel.

## 2. Prerequisites
- **Phase 05** (TipTap editor & `PATCH /api/v1/pages/:id` save pipeline).

## 3. Tasks
1. Create custom TipTap `internalLink` node (`targetPageId`, `labelFallback`) + `[[` Suggestion popover with keyboard navigation, live page filtering, and `Create "<query>"` option.
2. Render `internalLink` pills with live title lookup from workspace page tree and muted `(In Trash)` styling for soft-deleted targets.
3. Implement server-side link extraction in `PATCH /api/v1/pages/:id` transaction: validate all `targetPageId` belong to `workspaceId`, extract `contextSnippet`, and sync `page_links`.
4. Implement `GET /api/v1/pages/:id/backlinks` and build the **Backlinks** section in the Right Context Panel.

## 4. Deliverables
- `[[` link picker & `internalLink` TipTap node.
- Transactional `page_links` synchronization & Backlinks panel.

## 5. Acceptance Criteria
- Renaming a linked target page updates link display and preserves backlinks.
- Removing a link from source page and saving removes the backlink.
- Soft-deleted source pages are excluded from active backlinks.
- Linking to a page ID outside the user's workspace is rejected.

## 6. Tests
- Unit: `internalLink` + snippet extractor.
- Integration: link sync on save, backlinks query, cross-workspace link rejection.
- E2E: type `[[` -> create new page -> click link -> rename target -> verify backlink on target page.

## 7. Risks & Mitigations
- *Risk*: Deleting a target page leaves dangling UI expectations.
- *Mitigation*: Keep `targetPageId` in `contentJson`, render `(In Trash)` pill, and allow navigation/restore.

## 8. Non-Goals
- No graph canvas visualization yet (Phase 07).

## 9. Exit Gate
Internal links and backlinks are bidirectional, rename-safe, and verified by integration and E2E tests.
