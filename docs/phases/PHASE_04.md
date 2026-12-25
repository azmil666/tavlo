# Phase 04 — Workspace Navigation, Nested Pages & Tree Management

**Related**: [PRD](../product/PRD.md) · [INFORMATION_ARCHITECTURE](../product/INFORMATION_ARCHITECTURE.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Implement nested page CRUD, sidebar tree navigation, page reparenting/reordering with cycle prevention, and Trash (soft-delete, restore, permanent delete).

## 2. Prerequisites
- **Phase 01** (Sidebar layout) and **Phase 03** (Authenticated workspace).

## 3. Tasks
1. Implement `PagesModule` endpoints: `GET /pages/tree`, `GET /pages/trash`, `POST /pages`, `GET /pages/:id`, `POST /pages/:id/move`, `DELETE /pages/:id`, `POST /pages/:id/restore`, `DELETE /pages/:id/permanent`.
2. Implement server-side cycle detection and max-depth validation (`OQ-006`) on `move`.
3. Build Sidebar Page Tree component with expand/collapse, keyboard arrow navigation, `+ New Page` (root & child), inline rename, and move/delete menu.
4. Build `/app/trash` screen with `Restore` and `Delete Permanently` confirmation dialog.
5. Handle empty workspace state, loading skeletons, and `404` page-not-found state.

## 4. Deliverables
- Page tree API + Trash API.
- Interactive Sidebar Tree and `/app/trash` UI.

## 5. Acceptance Criteria
- Moving a page into itself or a descendant returns `400 VALIDATION_ERROR`.
- Soft-deleted pages disappear from active tree and appear in `/app/trash`.
- Restoring a page whose parent is still deleted promotes it to root (`parentPageId = null`).
- Cross-user `GET /pages/:id` returns `404` / `403` (IDOR check).

## 6. Tests
- Unit: cycle detection & depth calculation.
- Integration: CRUD, move, soft-delete, restore, permanent delete, IDOR isolation.
- E2E: create nested page -> rename -> move -> soft-delete -> restore from Trash.

## 7. Risks & Mitigations
- *Risk*: Optimistic tree UI gets out of sync if `move` fails.
- *Mitigation*: Rollback optimistic state and show error toast on non-2xx response.

## 8. Non-Goals
- No rich-text block editing yet (title/basic placeholder only until Phase 05).

## 9. Exit Gate & Implementation Status
- **Completed and verified**:
  - `PagesModule`, `PagesController`, `PagesService`, and `page-tree.utils.ts` implementing `GET /api/v1/pages/tree`, `GET /api/v1/pages/trash`, `POST /api/v1/pages`, `GET /api/v1/pages/:id`, `PATCH /api/v1/pages/:id`, `POST /api/v1/pages/:id/move`, `DELETE /api/v1/pages/:id`, `POST /api/v1/pages/:id/restore`, and `DELETE /api/v1/pages/:id/permanent`.
  - Cycle detection, 10-level subtree depth enforcement (`OQ-006` / `DEC-015`), recursive soft-delete & subtree restore (`DEC-016`), and recursive permanent deletion with active-descendant guard (`DEC-017`).
  - Interactive `SidebarPageTree` with expand/collapse, keyboard arrow navigation, inline rename, move dialog with optimistic rollback on error, and `/app/trash` recovery UI.
  - Unit tests (`page-tree.utils.spec.ts`, `SidebarPageTree.test.tsx`, `TrashPage.test.tsx`), DB integration tests (`pages.integration.spec.ts` on PostgreSQL 16), and Playwright E2E + Axe tests (`phase04.pages.spec.ts`) passing.
- **Blocked / Not started**: None. Phase 04 exit gate is satisfied.
