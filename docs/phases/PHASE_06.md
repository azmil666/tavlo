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

## 9. Exit Gate & Implementation Status
- **Completed and verified**:
  - Custom TipTap `internalLink` node (`targetPageId`, `labelFallback`), `[[` suggestion trigger, keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`, `Escape`), live page filtering, and `Create "<query>"` on-the-fly page creation (`InternalLinkExtension.tsx`, `InternalLinkPopover.tsx`, `internalLinkUtils.ts`).
  - Live title resolution from workspace page state, `(In Trash)` styling with restore/Trash prompt for soft-deleted targets, and graceful fallback for permanently deleted targets (`RichTextEditor.tsx`, `WorkspaceShellPage.tsx`).
  - Transactional server-side `internalLink` validation, same-workspace target enforcement, deterministic `contextSnippet` extraction, and `page_links` synchronisation in `PATCH /api/v1/pages/:id` (`tiptap-content.utils.ts`, `pages.service.ts`).
  - `GET /api/v1/pages/:id/backlinks` endpoint (`pages.controller.ts`, `pages.service.ts`) excluding soft-deleted source pages, and Backlinks Context Panel UI with count badge, loading/empty/error states, and live refresh (`WorkspaceShellPage.tsx`).
  - Verification results:
    - Unit tests (`pnpm test`): `@tavlo/shared` 1 passed (1 file), `@tavlo/api` 17 passed (5 suites), `@tavlo/web` 18 passed (9 files).
    - PostgreSQL integration tests (`test:integration`): 22 passed (5 suites).
    - Playwright E2E + Axe (`pnpm test:e2e`): 14 passed.
    - `pnpm build`, `pnpm typecheck`, `pnpm lint` (0 errors), and `pnpm format:check` all passed.
    - Manual verification completed.
- **Blocked / Not started**: None. Phase 06 exit gate is satisfied.
