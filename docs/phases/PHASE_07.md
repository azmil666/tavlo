# Phase 07 — Local Knowledge Graph Exploration

**Related**: [GRAPH_AND_LINKING](../engineering/GRAPH_AND_LINKING.md) · [ACCESSIBILITY_AND_RESPONSIVE](../product/ACCESSIBILITY_AND_RESPONSIVE.md) · [DECISIONS](../decisions/DECISIONS.md)

## 1. Scope
Execute the `OQ-002` 40-node graph library prototype (Cytoscape.js vs. React Flow), record the decision in `DECISIONS.md`, and implement the Local Knowledge Graph backend neighborhood endpoint (`depth=1|2`) and interactive graph UI (in Context Panel and `/app/graph`) paired with an accessible Connections List.

## 2. Prerequisites
- **Phase 06** (`page_links` populated).
- **Pre-implementation Gate**: Complete `OQ-002` 40-node, 2-hop prototype benchmarking Cytoscape.js vs. React Flow and record the approved choice in `DECISIONS.md`.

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

## 9. Exit Gate
Local Graph renders accurately at depth 1 & 2, supports navigation, and passes accessibility checks.
