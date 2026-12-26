# Open Questions & Source Conflicts — Tavlo

**Related**: [DECISIONS](./DECISIONS.md) · [PHASE_00](../phases/PHASE_00.md)

All items below are **OPEN**. Recommendations are explicitly marked as **Proposal** and must not be treated as approved decisions until finalised and moved to [DECISIONS.md](./DECISIONS.md).

---

### OQ-001 — External Reference Report & Blueprint Verification
- **Status**: `RESOLVED (Phase 01 Baseline)` — Current documentation + GoShuin visual reference (`https://aestudio.studio/goshuin/en`) is accepted as the implementation baseline (`DEC-012`). The original external report remains unverified and its contents are not invented.
- **Why it matters**: If an external *Tavlo Project Report* or *Product Blueprint* contains specific non-functional SLAs, copy, or edge-case rules not stated in the session prompt, relying solely on prompt-derived docs could miss them.
- **Available alternatives**:
  1. Treat the current approved documentation set (built from the session prompt + GoShuin visual reference) as the complete Phase 00 baseline.
  2. Supply the external *Tavlo Project Report* / *Blueprint* files for a diff pass before starting Phase 01.
- **Advantages & disadvantages**:
  - *Alternative 1*: Zero delay to Phase 01; assumes all required scope was captured in the prompt.
  - *Alternative 2*: Guarantees 100% parity with external documents; delays Phase 01 until files are provided.
- **Recommendation (Proposal)**: Proceed with Alternative 1 as the Phase 00 baseline unless you have additional external files to attach before Phase 01 kickoff.
- **When it must be finalised**: Before closing **Phase 00** / starting **Phase 01**.

---

### OQ-002 — Local Graph Library: Cytoscape.js vs. React Flow
- **Status**: `RESOLVED (Phase 07 Milestone 0)` — Approved **Cytoscape.js** (`DEC-018`) following the 40-node, 60-edge, 2-hop benchmark prototype (lazy-loaded via `React.lazy` and paired with the synchronized accessible **Connections List**).
- **Why it matters**: The Local Knowledge Graph is a core differentiator ("Connecting" pillar). Switching graph libraries after building node/edge interactions and styling creates significant rework.
- **Available alternatives**:
  1. **Cytoscape.js**: Dedicated graph/network visualization engine with built-in force-directed (`cose`/`fcose`) and concentric layouts.
  2. **React Flow**: React-native node-and-edge canvas using standard React/Tailwind components, paired with a layout engine (e.g., `d3-force` or `dagre`).
- **Advantages & disadvantages**:
  - *Cytoscape.js*: (+) Built-in organic/concentric layouts, strong performance for 50–100+ nodes, mature graph algorithms. (–) Imperative canvas API feels less idiomatic in React; custom editorial styling requires Cytoscape style sheets.
  - *React Flow*: (+) Idiomatic React/Tailwind node rendering, easy custom HTML/CSS styling. (–) Designed primarily for workflow/node-editor diagrams; requires manual force-layout integration and has heavier DOM overhead for 100-node knowledge graphs.
- **Recommendation (Proposal)**: Run a time-boxed **40-node, 2-hop prototype** in both libraries as a **prerequisite to Phase 07** (not blocking Phases 01–06), benchmarking bundle size, layout clarity, and keyboard/accessibility list synchronization.
- **When it must be finalised**: Before starting **Phase 07 (Local Knowledge Graph Exploration)**.

---

### OQ-003 — Package Manager & Monorepo Workspace Tooling
- **Status**: `RESOLVED (Phase 01)` — Approved **`pnpm` workspaces** (`DEC-010`).
- **Why it matters**: `apps/web`, `apps/api`, `packages/shared`, and `e2e` must share TypeScript types cleanly in local dev and CI without phantom dependency bugs.
- **Available alternatives**:
  1. **`pnpm` workspaces**
  2. **`npm` workspaces**
- **Advantages & disadvantages**:
  - *`pnpm`*: (+) Fast, disk-efficient, strict `node_modules` isolation prevents accidental undeclared imports. (–) Requires `pnpm` installed (or Corepack enabled) in local/CI environments.
  - *`npm` workspaces*: (+) Zero extra tooling beyond Node.js. (–) Slower installs and hoisted `node_modules` can hide missing dependency declarations.
- **Recommendation (Proposal)**: Use **`pnpm` workspaces** via Node Corepack.
- **When it must be finalised**: At the start of **Phase 01** (monorepo bootstrap).

---

### OQ-004 — Unit & Integration Test Runner
- **Status**: `RESOLVED (Phase 01)` — Approved **Vitest** (`apps/web`, `packages/shared`), **Jest** (`apps/api`), and **Playwright** (`e2e`) (`DEC-011`).
- **Why it matters**: Consistent test tooling reduces friction across `packages/shared`, `apps/web`, and `apps/api` (NestJS).
- **Available alternatives**:
  1. **Vitest** across `apps/web`, `packages/shared`, and `apps/api` (with Supertest).
  2. **Vitest** for `apps/web` & `packages/shared` + **Jest** (NestJS default) for `apps/api`.
- **Advantages & disadvantages**:
  - *Vitest everywhere*: (+) Single config/syntax, fast ESM/TS execution. (–) NestJS DI metadata (`emitDecoratorMetadata`) requires `unplugin-swc` setup in Vitest.
  - *Vitest (web/shared) + Jest (api)*: (+) Zero friction with NestJS decorators and `@nestjs/testing`. (–) Two test runner configs in the monorepo.
- **Recommendation (Proposal)**: Use **Vitest** for `apps/web` & `packages/shared`, and **Jest** for `apps/api` (unless a quick Phase 01 setup confirms `unplugin-swc` + Vitest works cleanly), plus **Playwright** for `e2e/`.
- **When it must be finalised**: At the start of **Phase 01** (before writing Phase 01/02 tests).

---

### OQ-005 — Session Lifetime & Idle Expiry
- **Status**: `RESOLVED (Phase 03)` — Approved **14-day sliding inactivity timeout** capped at **30-day absolute lifetime** from session creation (`DEC-013`). Inactivity expiry extends on authenticated activity without exceeding absolute expiry; expired sessions are rejected and revoked; browser cookie expiration stays synchronized.
- **Why it matters**: Balances user convenience (not being logged out mid-week) against security exposure if a browser session is left unattended.
- **Available alternatives**:
  1. **14-day sliding expiration** (extended when `last_seen_at` > 24h old) with **30-day absolute cap**.
  2. **7-day fixed expiration** (re-authenticate weekly).
- **Advantages & disadvantages**:
  - *14-day sliding / 30-day cap*: (+) Smooth daily PKM experience without frequent logins; bounded max lifetime. (–) Slightly longer window if a device is lost without manual logout.
  - *7-day fixed*: (+) Tighter exposure window. (–) Interrupts users weekly even with daily use.
- **Recommendation (Proposal)**: **14-day sliding expiration with a 30-day absolute maximum lifetime**.
- **When it must be finalised**: Before starting **Phase 03 (Authentication & Sessions)**.

---

### OQ-006 — Page Nesting Depth & Revision Retention Limits
- **Status**: `RESOLVED & IMPLEMENTED (Phase 04 / Phase 11)` — **Page nesting depth cap (`10` levels, root = depth 1)** is Approved (`DEC-015`). **Revision retention & snapshot policy** is Approved (`DEC-019`) and implemented & verified in Phase 11:
  1. **Automatic revisions (`auto`)**: At most `1` per page in any `5`-minute interval, created only when `title` or `contentJson` actually changes (never for unchanged autosaves or metadata-only updates).
  2. **Hard retention cap**: Maximum `50` revisions per page across all revision types (`auto`, `manual`, `pre_restore`).
  3. **Pruning priority**: Delete oldest `auto` revisions first; if total revisions still exceed `50` due to `manual` or `pre_restore` revisions, prune the oldest remaining revisions until `<= 50` (older `manual`/`pre_restore` revisions may eventually be pruned to enforce the hard cap).
  4. **Manual checkpoints (`manual`)**: Always created immediately when requested, even if content matches the previous revision.
  5. **Pre-restore snapshots (`pre_restore`)**: Always preserve current page state as a `pre_restore` revision before applying a restore.
  6. **No age-based expiry**: No separate TTL/age-based pruning.
- **Why it matters**: Unbounded tree nesting degrades sidebar usability and cycle-check performance; unbounded `JSONB` snapshots cause unnecessary PostgreSQL storage growth.
- **Available alternatives**:
  1. **Depth cap `10`**, auto-revision throttle **1 per 5 minutes**, retention cap **50 revisions per page** (pruning oldest `auto` revisions first; retaining `manual` checkpoints).
  2. **Depth cap `5`**, auto-revision throttle **1 per 15 minutes**, retention cap **25 revisions per page**.
- **Advantages & disadvantages**:
  - *Alternative 1 (10 / 5 min / 50)*: (+) Generous hierarchy for deep research notes and granular recovery points. (–) Moderately higher `page_revisions` row count for heavy editors.
  - *Alternative 2 (5 / 15 min / 25)*: (+) Lower storage footprint. (–) Depth 5 can feel restrictive for structured outlines; 15-min gap risks losing recent edits.
- **Recommendation (Proposal)**: **Depth cap `10`**, **1 auto-revision per 5 minutes**, and **50 revisions per page** cap.
- **When it must be finalised**: Depth cap before **Phase 04 (Nested Pages)**; revision retention before **Phase 11 (Page Revisions)**.

---

### OQ-007 — Starter Welcome Page on Registration
- **Status**: `RESOLVED (Phase 03)` — Approved creating **1 editable `"Welcome to Tavlo"` starter page** atomically inside the new user's workspace during registration (`DEC-014`), with concise introductory content (page creation, organisation, internal links, backlinks) and no additional sample pages, tags, or collections.
- **Why it matters**: First-time users landing on an empty workspace may not immediately discover `[[` internal linking or tags.
- **Available alternatives**:
  1. **Seed 1 editable `"Welcome to Tavlo"` page** explaining headings, `[[` linking, and tags.
  2. **Completely empty workspace** with an onboarding empty-state card.
- **Advantages & disadvantages**:
  - *Seeded welcome page*: (+) Immediate demonstration of Tavlo's editor and linking workflow; zero blank-page friction. (–) User has to delete/archive it if they want a clean slate.
  - *Empty workspace*: (+) Cleanest possible start. (–) Requires user to create a page before seeing the editor.
- **Recommendation (Proposal)**: **Seed 1 editable `"Welcome to Tavlo"` page** upon registration.
- **When it must be finalised**: Before starting **Phase 03 (Authentication & Personal Workspace Provisioning)**.
