# Product Brief — Tavlo

**Related**: [PRD](./PRD.md) · [USER_JOURNEYS](./USER_JOURNEYS.md) · [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md)

---

## 1. Vision & Positioning
**Tavlo** is an English-first personal knowledge management (PKM) web application designed for individuals who think in connected notes rather than rigid spreadsheets.

While all-in-one suites like Notion optimize for team databases, project boards, and complex permissions, Tavlo focuses on **quiet, durable personal thinking**:
- **Writing**: Distraction-free, structured rich-text editing with reliable autosave.
- **Organising**: Flexible nested pages, tags, and curated collections.
- **Connecting**: Stable ID-based internal links (`[[Page]]`) and automatic bidirectional backlinks.
- **Discovering**: Local knowledge graph exploration, ranked PostgreSQL full-text search, and explainable rule-based related-page suggestions.

> **Anti-Goal**: Tavlo is **not** a full Notion clone. It intentionally omits team collaboration, complex relational databases, Kanban boards, and AI chat wrappers in the MVP so the core writing and knowledge-connection loop remains fast, predictable, and calm.

---

## 2. Target Audience (MVP)
- **Primary Persona**: Individual knowledge workers, researchers, writers, software engineers, and lifelong learners who want a single private, web-accessible English workspace to capture notes, link ideas over time, and rediscover forgotten context.
- **Language**: English-first UI and search stemming (`english` PostgreSQL text search configuration). No Japanese-language localization is required.

---

## 3. The Four Product Pillars

| Pillar | What It Means in Tavlo (MVP) | Primary Surfaces |
| :--- | :--- | :--- |
| **Writing** | Structured rich-text blocks (headings, lists, code, quotes, callouts, dividers), keyboard-first flow, reliable debounced autosave, and basic page revisions. | TipTap Editor, Revision History Drawer |
| **Organising** | Nested page hierarchy in the sidebar, flat cross-cutting tags, and curated collections that group pages without moving them in the tree. | Sidebar Page Tree, Tags & Collections Views |
| **Connecting** | Stable internal links stored by `targetPageId` (surviving page renames), automatic backlinks showing incoming context, and a 1–2 hop local graph. | `[[` Link Picker, Backlinks Panel, Local Graph Panel/View |
| **Discovering** | Fast PostgreSQL full-text search with highlighted snippets, tag/collection filters, and explainable rule-based related-page suggestions ("why this is related"). | Command Palette (`Cmd/Ctrl+K`), Search View, Related Pages Panel |

---

## 4. Scope Summary: MVP vs. Post-MVP vs. Deferred

### In-Scope (MVP)
1. **Authentication & Personal Workspace**: Registration, login, logout, server-managed `HttpOnly` cookie sessions, and automatic provisioning of one personal workspace per user.
2. **Nested Pages**: Create, rename, reorder, reparent (with cycle prevention), archive/trash, and restore pages.
3. **Structured Rich-Text Editor & Autosave**: TipTap editor with ProseMirror JSON persistence, clear save states (`Saved`, `Saving…`, `Unsaved`, `Error`), and conflict protection.
4. **Internal Links & Backlinks**: Insert links to existing pages (or create-on-the-fly), survive renames, inspect incoming backlinks with surrounding snippet context.
5. **Local Knowledge Graph**: Interactive 1-hop and 2-hop neighborhood graph centered on the active page, plus accessible list fallback.
6. **PostgreSQL Full-Text Search**: Ranked keyword search across titles and body text with snippets and tag/collection filtering.
7. **Tags & Collections**: Multi-tag pages and group pages into named collections.
8. **Explainable Related-Page Suggestions**: Deterministic, rule-based suggestions (shared tags, shared collections, 2-hop graph co-citation/neighbors, lexical overlap) with human-readable reasons.
9. **Basic Page Revisions**: Periodic/manual snapshots with read-only preview and safe restore.
10. **Security, Testing & Deployment**: OWASP-aligned session/XSS/IDOR controls, automated unit/integration/Playwright E2E tests, and production deployment setup.

### Explicitly Deferred (Out of Scope for MVP)
- Multi-user collaboration, real-time co-editing, shared workspaces, or public page publishing.
- AI chat, AI writing assistants, or LLM-generated summaries.
- Semantic/vector search (`pgvector` / embeddings).
- Complex database views (tables, Kanban, calendars, galleries, formulas).
- Native mobile apps (iOS/Android) — mobile web is supported via responsive design.
- Offline multi-device sync / CRDT conflict resolution.
- File/image attachments (S3-compatible object storage is designated for when attachments are implemented post-MVP).

---

## 5. Visual & Brand Direction
- **Japanese-Inspired Editorial Aesthetic** *(informed by visual reference study of GoShuin, `https://aestudio.studio/goshuin/en`)*: Warm ivory/washi (`#FAF7F2`) and cream (`#F7F4EC`) backgrounds, ink charcoal (`#1C1B19`) typography, deep indigo (`#223A5E`) and muted navy (`#253B48`) primary surfaces, muted vermilion (`#B84A39`) highlights, antique gold (`#B08D57`) subtle details, and fine `1px` hairline structural borders.
- **Typography**: Refined high-contrast serif display headings paired with a crisp, readable sans-serif UI (with tracked-out uppercase eyebrows) and monospace code blocks.
- **Dual Tone**:
  - **Marketing Site (`/`)**: Expressive editorial split/grid layout with subtle paper grain and restrained Japanese-inspired geometric linework.
  - **Workspace (`/app/*`)**: Restrained, flat, low-glare environment without decorative textures so long writing sessions remain comfortable.
- **Originality**: Do not copy GoShuin's brand name, logo, illustrations, copy, or exact composition.
