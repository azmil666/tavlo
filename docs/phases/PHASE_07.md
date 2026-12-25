# Phase 07 — Local Knowledge Graph Exploration

**Related**: [GRAPH_AND_LINKING](../engineering/GRAPH_AND_LINKING.md) · [ACCESSIBILITY_AND_RESPONSIVE](../product/ACCESSIBILITY_AND_RESPONSIVE.md) · [DECISIONS](../decisions/DECISIONS.md)

## 1. Scope
Execute the `OQ-002` 40-node graph library prototype (Cytoscape.js vs. React Flow), record the decision in `DECISIONS.md`, and implement the Local Knowledge Graph backend neighborhood endpoint (`depth=1|2`) and interactive graph UI (in Context Panel and `/app/graph`) paired with an accessible Connections List.

## 2. Prerequisites
- **Phase 06** (`page_links` populated).
- **Pre-implementation Gate (`OQ-002`)**: **Completed** (`DEC-018` — Cytoscape.js selected over React Flow after 40-node, 60-edge, 2-hop prototype evaluation).

## 3. Tasks
1. Implement `GET /api/v1/pages/:id/graph?depth=1|2` with 100-node safety cap, active-page filtering (`deletedAt IS NULL`), and `hop` metadata.
2. Build Graph Canvas component using the chosen library styled with Tavlo palette (Deep Indigo center node, Charcoal/Ivory neighbors, subtle edges).
3. Add interactive controls: `1 hop` / `2 hops` toggle, `Re-center`, `Fit/Zoom`, hover neighbor highlight, and click-to-navigate.
4. Build synchronized accessible **Connections List** view for keyboard and screen-reader users.
5. Handle empty (0-edge), loading, and error states.

## 4. Deliverables
- `GET /api/v1/pages/:id/graph` endpoint.
- Embedded Local Graph tab + full `/app/graph` view + accessible Connections List.

## 5. Acceptance Criteria
- Depth 1 returns center + direct incoming/outgoing neighbors; Depth 2 includes 2-hop neighbors up to 100 nodes.
- Clicking any node navigates to `/app/pages/:id`.
- Keyboard-only user can inspect and navigate all connections via the Connections List.

## 6. Tests
- Unit: BFS neighborhood builder & 100-node cap logic.
- Integration: depth 1 vs. depth 2 response, deleted page exclusion, owner check.
- E2E: open Local Graph -> toggle 2 hops -> click node -> verify navigation.

## 7. Risks & Mitigations
- *Risk*: Dense graphs overlap labels on small panel widths.
- *Mitigation*: Provide `Expand` button to `/app/graph` and tune force/concentric spacing.

## 8. Non-Goals
- No global 10,000-node WebGL physics simulation or graph editing.

## 9. Exit Gate & Implementation Status
- **Completed and verified**:
  - **Milestone 0 (`OQ-002`)**: Cytoscape.js evaluated against React Flow on a 40-node, 60-edge, 2-hop dataset and approved in `DEC-018`.
  - **Milestone 1 (Backend)**: `GET /api/v1/pages/:id/graph?depth=1|2` (`page-graph.utils.ts`, `pages.dto.ts`, `pages.service.ts`, `pages.controller.ts`) with BFS traversal, directed edge preservation, active-only filtering (`deletedAt IS NULL`), workspace isolation, invalid-depth `400` rejection, deterministic 100-node cap + `truncated` flag, unit tests (`page-graph.utils.spec.ts`), and PostgreSQL integration tests (`pages.integration.spec.ts`).
  - **Milestone 2 (Canvas)**: Lazy-loaded Cytoscape.js canvas (`LocalGraphCanvas.tsx`, `graphUtils.ts`) with Tavlo editorial palette, `concentric` layout, `1 hop`/`2 hops` toggle, `Re-center`, `Fit to View`, `Expand`, hover/selection highlighting, `prefers-reduced-motion` support, and Context Panel integration (`WorkspaceShellPage.tsx`).
  - **Milestone 3 (Connections List)**: Accessible, Cytoscape-independent `ConnectionsList.tsx` grouped by hop distance with edge direction labels, `aria-live="polite"` announcements, and bidirectional selection sync with `LocalGraphCanvas`.
  - **Milestone 4 (`/app/graph` Explorer)**: Dedicated authenticated `GraphExplorerPage.tsx` supporting `?center=<pageId>&depth=1|2`, default workspace center, graceful missing-page recovery, `Set as center` with browser back/forward history, and responsive desktop/mobile layout.
  - **Verification**:
    - `pnpm build`, `pnpm typecheck`, `pnpm lint` (0 errors), `pnpm format:check`: passed.
    - `pnpm test`: `@tavlo/shared` 1 passed (1 file), `@tavlo/api` 20 passed (6 suites), `@tavlo/web` 28 passed (12 files).
    - `test:integration`: 23 passed (5 suites).
    - `pnpm test:e2e`: 17 passed (including Axe checks and 375px mobile checks).
- **Blocked / Not started**: None. Phase 07 exit gate is satisfied.

## 10. Milestone 0 Evaluation Findings (`OQ-002`)
- **Status**: Milestone 0 evaluation complete; Phase 07 production implementation (`GET /api/v1/pages/:id/graph`, Graph UI, Connections List) not started.
- **Benchmark Setup**: Identical 40-node, 60-edge, 2-hop synthetic dataset with varying title lengths, 3 dense clusters, Tavlo palette (`#223A5E` center, `#FAF7F2`/`#F3EFE6` neighbors, `#C8BFA8` edges), `320px` panel width, Vite 6.4.6 production build, and headless Chromium (3 runs).
- **Measured Results**:
  - **Initial render + layout**: Cytoscape.js (`concentric` built-in) `57.8–77.0 ms` (median `57.8 ms`); React Flow (precomputed coordinates, no built-in layout engine) `21.4–35.0 ms` (median `21.9 ms`).
  - **Neighbor highlight update**: Cytoscape.js `0.6 ms`; React Flow `0.0–0.1 ms` (memo computation).
  - **Bundle size (with React 19 + ReactDOM baseline)**: Cytoscape.js `686.98 kB` JS (`218.04 kB` gzip, `0 kB` CSS); React Flow `423.56 kB` JS + `15.87 kB` CSS (`137.15 kB` gzip total, excluding a separate layout library).
- **Accessibility & Fit**: Cytoscape.js renders to `<canvas>` (`0` focusable DOM elements inside canvas) and requires the synchronized **Connections List** for keyboard/SR navigation. React Flow exposes `40` focusable DOM node wrappers (`tabindex`), but rectangular node cards crowd `320px` panels and lack built-in force/concentric graph layouts.
- **Decision**: Use **Cytoscape.js** (`DEC-018`) loaded via `React.lazy`, paired with the synchronized **Connections List**.
