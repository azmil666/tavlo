# Information Architecture — Tavlo

**Related**: [USER_JOURNEYS](./USER_JOURNEYS.md) · [SCREEN_SPECIFICATIONS](./SCREEN_SPECIFICATIONS.md) · [API_SPEC](../engineering/API_SPEC.md)

---

## 1. Sitemap & Route Map

### Public Routes
| Route | Screen | Auth Behavior |
| :--- | :--- | :--- |
| `/` | Marketing Landing Page | Public; shows "Open Workspace" CTA if already signed in |
| `/login` | Sign In | Redirects to `/app` if authenticated |
| `/register` | Create Account | Redirects to `/app` if authenticated |

### Authenticated Workspace Routes (`/app`)
All `/app/*` routes require a valid session cookie; unauthenticated requests redirect to `/login?next=<path>`.

| Route | Screen | Purpose |
| :--- | :--- | :--- |
| `/app` | Workspace Home / Active Page | Redirects to last-opened page, or displays Workspace Home empty/starter state |
| `/app/pages/:pageId` | Page Editor | Primary writing surface + collapsible Context Panel (Backlinks, Local Graph, Related, History) |
| `/app/graph` | Local Graph Explorer | Full-canvas local graph view (`depth=1|2`) centered on the active or last-selected page |
| `/app/search` | Full-Text Search | Dedicated search page with query, snippets, tag filter, and collection filter |
| `/app/collections` | Collections Index | List all collections in the workspace |
| `/app/collections/:collectionId` | Collection Detail | Curated list of pages in a collection |
| `/app/tags/:tagId` | Tag View | All active pages carrying a specific tag |
| `/app/trash` | Trash | Soft-deleted pages with Restore and Permanent Delete actions |
| `/app/settings` | Account & Workspace Settings | Profile (`displayName`), workspace name, password change, session sign-out |

---

## 2. Navigation Model

### Global Workspace Chrome (3-Zone Layout on Desktop)
1. **Left Sidebar (Collapsible, ~260px)**:
   - Workspace header + Quick Search trigger (`Cmd/Ctrl+K`)
   - Primary shortcuts: **Search**, **Collections**, **Tags** (collapsible list), **Trash**
   - **Pages Tree**: Nested collapsible hierarchy with `+ New Page` action
   - Bottom footer: User profile & **Settings** link
2. **Center Main Canvas (Fluid, centered reading column ~720px–780px max-width for editor)**:
   - Top bar: Breadcrumbs (`Parent / Child`), Save Status pill, Context Panel toggle, Page Actions menu (`History`, `Archive`, `Move to Trash`)
   - Page header: Editable title, Tags bar, Collection badges
   - TipTap rich-text editor
3. **Right Context Panel (Collapsible, ~320px–360px)**:
   - Tabbed inspector for the active page:
     - **Connections**: Backlinks list + Related Pages (with explanations)
     - **Graph**: Embedded Local Graph (1–2 hops) + "Expand" to `/app/graph`
     - **History**: Page Revisions timeline & preview

---

## 3. Organizing Principles: Hierarchy vs. Tags vs. Collections
- **Nested Pages (Tree)**: Best for structural containment (e.g., `Projects -> Tavlo -> Notes`). A page has **0 or 1** parent page.
- **Tags**: Best for lightweight, cross-cutting topics (`#architecture`, `#book-notes`). Many-to-many.
- **Collections**: Best for curated reading lists or thematic groupings without altering tree location. Many-to-many.
- **Internal Links**: Best for direct conceptual citations between any two pages.
