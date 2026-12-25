# Screen Specifications — Tavlo MVP

**Related**: [INFORMATION_ARCHITECTURE](./INFORMATION_ARCHITECTURE.md) · [DESIGN_SYSTEM](./DESIGN_SYSTEM.md) · [ACCESSIBILITY_AND_RESPONSIVE](./ACCESSIBILITY_AND_RESPONSIVE.md) · [PRD](./PRD.md)

---

## 1. Marketing Landing Page (`/`)
- **Layout (Editorial Split & Structured Grid)**:
  - Top bar: Tavlo wordmark (serif), concise anchor links, `Sign In`, and `Get Started` CTA separated by a `1px` hairline rule (`#E4DDD0`).
  - Hero: Asymmetric split layout on warm ivory (`#FAF7F2`)—left column with tracked-out uppercase eyebrow, large serif display headline, calm subheadline, and hairline-underlined CTAs (`Get Started →`, `Sign In`); right panel featuring a muted navy/indigo textile-accented editorial visual card (`#253B48`) with subtle antique gold geometric linework (`#C4A468`) and vermilion (`#D15A3E`) seal accent.
  - Four Pillars Grid: Clean hairline-framed cards for **Writing**, **Organising**, **Connecting**, and **Discovering**.
  - Footer bar: Minimal editorial links and a `Pause motion` toggle if ambient transitions are present.
- **States**: Static content; if session check returns an authenticated user, primary CTA changes to `Open Workspace →`.
- **Anti-Goal**: No copied GoShuin branding, logos, shrine illustrations, Japanese vertical stamps, or fabricated metrics.

## 2. Authentication Screens (`/login`, `/register`)
- **Components**: Centered `#FFFFFF` editorial card on `#FAF7F2` canvas with `1px` hairline border, tracked-out eyebrow (`TAVLO / ACCOUNT`), serif heading, email input, password input (with show/hide toggle), display name input (register only), deep indigo primary button, and cross-link (`Need an account?` / `Already have an account?`).
- **States**:
  - *Validation Error*: Inline field errors in muted vermilion (`#B84A39`) (e.g., `"Password must be at least 10 characters"`).
  - *Auth Error*: Banner `"Invalid email or password"` (login) or `"Unable to create account with this email"` (register).
  - *Loading*: Button disabled with `"Signing in…"` / `"Creating workspace…"`.

## 3. Workspace Home (`/app`)
- **Behavior**: Redirects to the user's most recently updated active page if one exists; otherwise displays a calm empty state (`"Your workspace is ready"`) with a `+ Create your first page` primary button.

## 4. Workspace Page Editor (`/app/pages/:pageId`)
- **Header**:
  - Breadcrumb trail (clickable ancestor links) with `1px` bottom hairline divider.
  - Save status badge: `Saved` (muted), `Saving…` (subtle), `Unsaved` (antique gold dot `#B08D57`), `Save failed` (vermilion `#B84A39` with `Retry`).
  - Toggle button for Right Context Panel (`Connections` / `Graph` / `History`).
  - Overflow menu (`…`): `Save Revision`, `Archive` / `Unarchive`, `Move to Trash`.
- **Metadata Strip**:
  - Editable Page Title (`h1` serif `#1C1B19`, placeholder `"Untitled"`).
  - Tag chips + `+ Add tag` combobox.
  - Collection badges + `+ Add to collection` picker.
- **Editor Surface**:
  - Pure flat `#FAF7F2` canvas (no paper grain/pattern) constrained to `~720px–740px` measure.
  - Minimal TipTap formatting toolbar + `[[` inline link menu.
- **States**:
  - *Loading*: Title + 4 paragraph skeleton lines.
  - *Not Found (`404`)*: Editorial empty state `"This page doesn't exist or was moved."` with `Back to Workspace` button.
  - *Conflict (`409`)*: Non-destructive banner `"This page was updated elsewhere. Reload latest or copy your changes."`

## 5. Context Panel: Backlinks & Related Pages
- **Backlinks Section**:
  - Count badge (`Backlinks (3)`).
  - Hairline-bordered cards on `#F3EFE6`: Source page title + highlighted snippet around the `[[link]]`. Clicking navigates to source page.
  - *Empty*: `"No pages link here yet."`
- **Related Pages Section**:
  - Up to 6 suggested pages ordered by deterministic rule score.
  - Each item shows: Title, `reasons[]` chips/text (e.g., `"Shares 2 tags: design, notes"`), and quick `Open` or `Dismiss` action.
  - *Empty*: `"Add tags, collections, or links to surface related notes."`

## 6. Local Graph View (Panel & `/app/graph`)
- **Scope**: Renders the **Local Graph** (`depth=1|2`) centered on the active page (or last-selected page when opening `/app/graph` directly).
- **Controls**: Depth toggle (`1 hop` | `2 hops`), `Re-center`, `Zoom +/- / Fit`, and an accessible **Connections List** toggle.
- **Canvas**: Interactive node-link diagram; center page highlighted in Deep Indigo (`#223A5E`), direct neighbors in Charcoal/Ivory, 2-hop neighbors muted.
- **States**:
  - *Loading*: Spinner inside bounded canvas.
  - *Empty (0 edges)*: `"No connections yet. Link another page using [[ to build your local graph."`

## 7. Command Palette (`Cmd/Ctrl+K`) & Search (`/app/search`)
- **Command Palette**: Modal dialog (`#FFFFFF` elevated surface) with auto-focused search input, keyboard arrow navigation, `Enter` to open page, `Esc` to close. Shows recent pages when query is empty.
- **Search Page (`/app/search`)**: Search input + Tag filter dropdown + Collection filter dropdown + paginated result cards with `ts_headline` snippets (`#F7F1E5` highlight tint).
- **Empty Results**: `"No pages matched your query."`

## 8. Collections (`/app/collections`, `/app/collections/:id`) & Tags (`/app/tags/:id`)
- **Collections Index**: Grid/list of hairline-bordered collection cards with name, description, and page count; `+ New Collection` modal.
- **Collection / Tag Detail**: Header with name, edit/delete actions, and list of member pages (title, updated timestamp).

## 9. Page Revisions Drawer (Context Panel -> `History`)
- **List**: Chronological snapshots (`Manual checkpoint`, `Autosave snapshot`, or `Pre-restore snapshot`, timestamp).
- **Preview**: Selecting a snapshot opens a read-only rendered view of that revision's title & content alongside `Restore this version` button.
- **Confirmation**: Restoring asks for confirmation and records a `pre_restore` snapshot first.

## 10. Trash (`/app/trash`)
- **List**: Soft-deleted pages with deletion date, `Restore` button, and `Delete Permanently` button (with confirmation dialog).
- **Empty**: `"Trash is empty."`

## 11. Settings (`/app/settings`)
- **Sections**: Profile (`displayName`, email read-only), Workspace Name, Change Password, Sign Out.
