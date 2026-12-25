# User Journeys — Tavlo MVP

**Related**: [PRD](./PRD.md) · [INFORMATION_ARCHITECTURE](./INFORMATION_ARCHITECTURE.md) · [SCREEN_SPECIFICATIONS](./SCREEN_SPECIFICATIONS.md)

---

## Journey 1: First-Time Onboarding (Marketing -> Workspace)
1. **Entry**: Visitor lands on `/` (Marketing Home). Reads the four pillars (Writing, Organising, Connecting, Discovering).
2. **Action**: Clicks **Get Started** -> navigates to `/register`.
3. **Registration**: Enters email, password, and display name; submits form.
4. **System**: Creates `User`, hashes password, provisions 1 personal `Workspace` and an optional starter page ("Welcome to Tavlo"), sets `HttpOnly` session cookie.
5. **Landing**: Redirects to `/app` showing the sidebar tree and starter page in the editor.

## Journey 2: Capturing & Structuring a Note (Writing + Autosave)
1. **Trigger**: User clicks **New Page** in the sidebar (or presses shortcut) and types title `"Distributed Systems Notes"`.
2. **Writing**: Types headings, bullet lists, and a code block.
3. **Feedback**: Save indicator transitions `Unsaved` -> `Saving…` -> `Saved` within ~1 second of pausing.
4. **Edge Case (Network Drop)**: If save fails, indicator shows `Save failed — Retry`, edits remain in editor memory, and clicking `Retry` (or next edit) persists changes.

## Journey 3: Connecting Ideas with `[[` Links & Backlinks
1. **Trigger**: Inside `"Distributed Systems Notes"`, user types `[[Consensus`.
2. **Picker**: Inline popover lists matching pages; if `"Consensus Algorithms"` doesn't exist, user selects **Create "Consensus Algorithms"**.
3. **Result**: Editor inserts an `internalLink` pill pointing to the new page's `targetPageId`. Save extracts the `PageLink` row.
4. **Navigation**: User clicks the pill -> opens `"Consensus Algorithms"`.
5. **Discovery**: Opening the **Backlinks** panel on `"Consensus Algorithms"` shows `"Distributed Systems Notes"` with the surrounding sentence snippet.
6. **Rename Resilience**: User renames `"Consensus Algorithms"` to `"Raft & Consensus"`; the link pill and backlink remain intact.

## Journey 4: Exploring the Local Knowledge Graph
1. **Trigger**: On `"Raft & Consensus"`, user clicks **Local Graph** in the context panel (or header).
2. **Explore**: Sees center node `"Raft & Consensus"` connected to `"Distributed Systems Notes"` (1 hop). Toggles **2 hops** to see second-degree neighbors.
3. **Navigate**: Clicks a 2-hop neighbor node -> navigates to that page.

## Journey 5: Organising with Tags & Collections
1. **Tagging**: User adds tags `architecture` and `study` in the page metadata bar.
2. **Collecting**: Adds the page to a collection `"Engineering Foundations"`.
3. **Browsing**: Clicks `"Engineering Foundations"` in the sidebar to view all curated pages in that collection, regardless of where they live in the nested page tree.

## Journey 6: Rediscovering via Search & Related Suggestions
1. **Search**: User presses `Cmd/Ctrl+K`, types `raft quorum`, and sees ranked results with highlighted snippets. Presses `Enter` to jump to the page.
2. **Related Suggestions**: In the right-hand **Related Pages** panel, sees `"CAP Theorem Notes"` with explanation: `"Shares 2 tags: architecture, study"`.

## Journey 7: Recovering from an Accidental Edit (Page Revisions)
1. **Mistake**: User accidentally deletes a large section and autosave runs.
2. **Recovery**: Opens page **History** drawer, previews the earlier snapshot, and clicks **Restore this version**.
3. **Result**: Content is restored and a new snapshot is recorded so nothing is lost.
