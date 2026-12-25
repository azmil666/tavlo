# Phase 05 — Structured Rich-Text Editor & Reliable Autosave

**Related**: [EDITOR_SPEC](../engineering/EDITOR_SPEC.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Integrate TipTap rich-text editor for structured writing, implement server-side JSON validation and `contentText` extraction, and build reliable debounced autosave with optimistic concurrency (`version`).

## 2. Prerequisites
- **Phase 04** (Page CRUD & `/app/pages/:pageId` route).

## 3. Tasks
1. Configure TipTap in `apps/web` with StarterKit (headings 1–3, lists, blockquote, code block, bold/italic/strike/code, horizontal rule), `TaskList`/`TaskItem`, and external `Link` (`http`/`https` only).
2. Implement minimal editorial formatting toolbar and keyboard shortcuts.
3. Implement `PATCH /api/v1/pages/:id` with `expectedVersion` check (`409 CONFLICT` on mismatch), `512 KB` payload guard, and `contentJson -> contentText` extraction.
4. Build client autosave state machine (`saved` | `unsaved` | `saving` | `error` | `conflict`) with `1000ms` debounce, blur/unmount flush, `Cmd/Ctrl+S`, and `beforeunload` guard.

## 4. Deliverables
- TipTap editor component on `/app/pages/:pageId`.
- Autosave + optimistic concurrency backend & UI status pill.

## 5. Acceptance Criteria
- Formatted blocks persist accurately across browser reloads.
- `contentText` is populated in PostgreSQL on every save.
- Stale `expectedVersion` returns `409` and displays non-destructive conflict banner.
- Network failure transitions indicator to `Save failed — Retry` without losing editor buffer.

## 6. Tests
- Unit: TipTap JSON validator and `contentText` extractor.
- Integration: `PATCH` persistence, `409` conflict, oversized payload `400`.
- E2E: write headings/lists/code -> wait for `Saved` -> reload -> verify exact content.

## 7. Risks & Mitigations
- *Risk*: Race condition between rapid typing and in-flight `PATCH` responses.
- *Mitigation*: Serialize saves per page (queue next save if one is in-flight) and always send latest `version`.

## 8. Non-Goals
- No `[[` internal linking (Phase 06) or revision snapshots (Phase 11).

## 9. Exit Gate
Editor writes, autosaves, handles errors/conflicts gracefully, and passes all E2E persistence tests.
