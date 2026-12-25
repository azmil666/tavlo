# Editor Specification — Tavlo MVP

**Related**: [PRD](../product/PRD.md) · [GRAPH_AND_LINKING](./GRAPH_AND_LINKING.md) · [API_SPEC](./API_SPEC.md)

---

## 1. Editor Technology
- **Library**: TipTap (ProseMirror-based) in React (`@tiptap/react`, `@tiptap/starter-kit`, plus custom `InternalLink` node/mark).
- **Canonical Format**: TipTap JSON (`contentJson`) stored in PostgreSQL `JSONB`.

---

## 2. Supported Block & Inline Nodes (MVP)
- **Blocks**: `doc`, `paragraph`, `heading` (levels 1–3), `bulletList`, `orderedList`, `taskList` / `taskItem`, `blockquote`, `codeBlock`, `horizontalRule`.
- **Marks**: `bold`, `italic`, `strike`, `code`, `link` (external `https://` / `http://` URLs with `rel="noopener noreferrer"`).
- **Custom Inline Node — `internalLink`**:
  - Attributes: `targetPageId` (UUID, required), `labelFallback` (string, optional fallback if target is deleted).
  - Rendered as an interactive pill showing the live `targetPage.title` (fetched/resolved via workspace page cache) so renaming a page automatically updates how links to it appear.
  - Triggered by typing `[[` (Suggestion plugin) or clicking the toolbar link button.

---

## 3. Autosave & Concurrency Lifecycle
1. **Dirty Tracking**: Any TipTap `onUpdate` or title input change marks the page dirty (`status = 'unsaved'`).
2. **Debounce**: After `1000ms` of inactivity, client sends `PATCH /api/v1/pages/:id` with `{ title, contentJson, expectedVersion }`.
3. **Flush Triggers**: Immediate flush on editor blur, route navigation away from page, or `Cmd/Ctrl+S`. Register `beforeunload` warning only when `status === 'unsaved' | 'saving' | 'error'`.
4. **Optimistic Concurrency**:
   - Server checks `page.version === expectedVersion`.
   - On match: updates page, increments `version`, returns new `version` -> client sets `status = 'saved'`.
   - On mismatch: server returns `409 CONFLICT` -> client shows non-destructive conflict banner (`Reload latest` or `Copy local text`).

---

## 4. Server-Side Extraction Pipeline (on `PATCH /api/v1/pages/:id`)
1. **Schema & Size Validation**: Validate `contentJson.type === 'doc'` and payload size <= `512 KB` (configurable).
2. **Plain-Text Extraction (`contentText`)**: Recursively walk `contentJson` text nodes and `internalLink` labels to produce clean plain text for PostgreSQL `search_vector`.
3. **Internal Link Extraction**: Walk `contentJson` for all `internalLink` nodes -> extract unique `targetPageId` values + surrounding `~120`-char `contextSnippet` -> reconcile `page_links` rows inside the same DB transaction.
