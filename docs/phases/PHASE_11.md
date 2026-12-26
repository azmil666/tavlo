# Phase 11 — Basic Page Revisions & History

**Related**: [PRD](../product/PRD.md) · [DATABASE_DESIGN](../engineering/DATABASE_DESIGN.md) · [API_SPEC](../engineering/API_SPEC.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md)

## 1. Scope
Implement basic page revision snapshots (throttled autosave snapshots + manual checkpoints), revision history list, read-only preview, and non-destructive restore.

## 2. Prerequisites
- **Phase 05** (TipTap editor & `PATCH /api/v1/pages/:id`) and **OQ-006** (`RESOLVED` in `DEC-019`).

## 3. Tasks
1. Add throttled `auto` revision creation inside `PATCH /api/v1/pages/:id` (max `1` `auto` revision per `5` minutes only when `title` or `contentJson` actually changes) and hard `50`-revision per-page retention pruning (oldest `auto` first, then oldest remaining; no age-based expiry) per `DEC-019`.
2. Implement `GET /api/v1/pages/:id/revisions`, `GET /api/v1/pages/:id/revisions/:revisionId`, `POST /api/v1/pages/:id/revisions` (always creates `manual` checkpoint immediately), and `POST /api/v1/pages/:id/revisions/:revisionId/restore`.
3. Ensure `restore` validates `expectedVersion` (`409 CONFLICT`), records a `pre_restore` snapshot of current state before overwriting, increments `page.version`, recalculates `contentText` (FTS `search_vector`), re-syncs `page_links`, and enforces the `50`-revision cap transactionally.
4. Build the **History** tab/drawer in the Right Context Panel with snapshot list, read-only TipTap preview, and `Restore this version` confirmation.

## 4. Deliverables
- Revision endpoints in `PagesModule`.
- History drawer with preview & restore flow.

## 5. Acceptance Criteria
- Manual checkpoint creates a revision immediately.
- Rapid autosaves do not flood `page_revisions` (throttled).
- Restoring a revision updates the editor, preserves prior state as `pre_restore`, and updates backlinks/search.

## 6. Tests
- Integration: auto-throttle, manual checkpoint, restore creates `pre_restore` and re-syncs links/search, IDOR check.
- E2E: edit -> manual checkpoint -> edit -> open History -> preview -> restore -> verify restored content.

## 7. Risks & Mitigations
- *Risk*: Restoring while user has unsaved local edits in editor.
- *Mitigation*: Disable restore or flush/warn before restoring, then reload fresh page state + `version`.

## 8. Non-Goals
- No character-by-character CRDT timeline or visual side-by-side rich-text diffing.

## 9. Exit Gate
Revisions list, preview, and non-destructive restore pass all unit, PostgreSQL integration, and Playwright E2E tests (Exit Gate satisfied).

## 10. Implementation Status
- **Milestone 0 (Policy & Architecture Audit)**: Completed (`DEC-019`, `OQ-006`).
- **Milestone 1 (Backend Revision Snapshots & API)**: Completed and verified.
- **Milestone 2 (History UI, Preview & Restore Flow)**: Completed and verified.
- **Milestone 3 (Final Acceptance & Hardening)**: Completed and verified across unit, PostgreSQL 16 integration, and Playwright E2E suites.
