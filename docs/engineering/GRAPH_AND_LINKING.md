# Graph & Linking Specification — Tavlo MVP

**Related**: [EDITOR_SPEC](./EDITOR_SPEC.md) · [DATABASE_DESIGN](./DATABASE_DESIGN.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md)

---

## 1. Stable Internal Linking
- **Identity by ID, Not Title**: Links store `targetPageId` (UUID), never fragile title strings or file paths.
- **Create-on-the-Fly**: In the `[[` suggestion menu, if no existing page matches the typed query, the first/last action allows `Create "<query>"`, which calls `POST /api/v1/pages` and immediately inserts an `internalLink` node with the returned `id`.
- **Deleted Target Handling**: If `targetPageId` is soft-deleted (`deletedAt != null`), the link pill renders with a muted/strikethrough `(In Trash)` style and clicking opens a prompt to restore or navigate to Trash.

---

## 2. Backlinks
- **Query**: `SELECT` from `page_links` joined with `pages` where `target_page_id = :pageId`, `source_page.deleted_at IS NULL`, and `workspace_id = :workspaceId`.
- **Ordering**: Most recently updated `source_page` first.
- **Display**: Shows `sourceTitle`, `contextSnippet`, and `updatedAt`.

---

## 3. Local Knowledge Graph (`GET /api/v1/pages/:id/graph?depth=1|2`)
- **Neighborhood Traversal**:
  - **Depth 1**: Center page `P` + all active pages with an incoming or outgoing `PageLink` to/from `P`.
  - **Depth 2**: Depth 1 nodes + all active pages 1 hop away from Depth 1 nodes.
- **Safety Cap**: Maximum `100` nodes per graph response (prioritizing Depth 1, then highest-degree Depth 2 neighbors) to keep layout smooth.
- **Graph Library Decision (`OPEN`)**:
  - **Candidate A: Cytoscape.js** — Built for network/graph analysis, force-directed/concentric layouts, lightweight for read-only exploration.
  - **Candidate B: React Flow** — React-native node/edge components, great custom styling, heavier for automatic force-directed knowledge graphs.
  - **Resolution**: Marked `OPEN` in [OPEN_QUESTIONS.md](../decisions/OPEN_QUESTIONS.md); a small 40-node, 2-hop prototype as a **pre-implementation prerequisite for Phase 07** will benchmark both before committing.
- **Accessibility**: Every graph view pairs the visual canvas with a keyboard-navigable **Connections List**.
