# Phase 00 — Documentation Alignment & Pre-Implementation Readiness

**Related**: [ROADMAP](../engineering/ROADMAP.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md) · [DECISIONS](../decisions/DECISIONS.md)

## 1. Scope
Establish a complete, internally consistent, implementation-ready documentation system for **Tavlo** before writing application code, installing dependencies, or creating database migrations.

## 2. Prerequisites
- Product vision, MVP boundaries, proposed stack, and visual direction supplied.
- Visual reference screenshot (`https://aestudio.studio/goshuin/en`) reviewed and translated into Tavlo's original design system.

## 3. Tasks
1. Document product scope, pillars, and strict MVP vs. deferred boundaries ([PRODUCT_BRIEF.md](../product/PRODUCT_BRIEF.md), [PRD.md](../product/PRD.md)).
2. Document core user journeys, information architecture, and screen specifications ([USER_JOURNEYS.md](../product/USER_JOURNEYS.md), [INFORMATION_ARCHITECTURE.md](../product/INFORMATION_ARCHITECTURE.md), [SCREEN_SPECIFICATIONS.md](../product/SCREEN_SPECIFICATIONS.md)).
3. Integrate visual reference into design tokens, typography, editorial rules, and accessibility/responsive specs ([DESIGN_SYSTEM.md](../product/DESIGN_SYSTEM.md), [ACCESSIBILITY_AND_RESPONSIVE.md](../product/ACCESSIBILITY_AND_RESPONSIVE.md)).
4. Align technical contracts across architecture, database schema, REST API, TipTap editor, linking/graph, search/discovery, security, testing, and deployment ([docs/engineering/](../engineering/ARCHITECTURE.md)).
5. Record all unresolved technical/product choices with alternatives, trade-offs, proposals, and finalization deadlines ([OPEN_QUESTIONS.md](../decisions/OPEN_QUESTIONS.md)).
6. Validate phase numbering, dependency order, and non-overlapping scope across `PHASE_01.md`–`PHASE_13.md` ([ROADMAP.md](../engineering/ROADMAP.md)).

## 4. Deliverables
- Complete 36-file documentation suite (`README.md`, `AGENTS.md`, `docs/product/*`, `docs/engineering/*`, `docs/decisions/*`, `docs/phases/*`).
- Full cross-document audit confirming no schema/API/UI/phase contradictions.

## 5. Acceptance Criteria (Phase 00 Completion Criteria)
Phase 00 is complete **only when** all of the following are satisfied:
- [x] Product scope (MVP vs. post-MVP vs. deferred) is documented and agreed upon.
- [x] Core user journeys are documented.
- [x] Main screens and UI states (default, loading, empty, error) are specified.
- [x] Visual direction and design tokens (distinguishing confirmed vs. proposed) are documented.
- [x] Architecture and database proposals are consistent.
- [x] API and editor specifications agree.
- [x] Phase dependencies (`PHASE_01`–`PHASE_13`) are validated.
- [x] Remaining open decisions (`OQ-001`–`OQ-007`) are explicitly recorded without disguising proposals as approved decisions.

## 6. Tests
- Documentation audit verifying cross-links, consistent entity/route naming, and absence of deferred features in MVP contracts.

## 7. Risks & Mitigations
- *Risk*: Starting implementation while `OQ-003` (package manager) or `OQ-004` (test runner) remain open.
- *Mitigation*: Explicitly gate monorepo bootstrap in Phase 01 on resolving `OQ-003`/`OQ-004`, and gate Phase 07 on the `OQ-002` 40-node graph prototype.

## 8. Non-Goals
- No application source code, `package.json`, dependency installation, database migrations, or Git operations.
- No 40-node graph library prototype yet (moved to pre-Phase 07 prerequisite so it does not block Phases 01–06).

## 9. Exit Gate
All 8 Phase 00 completion criteria above are met and user sign-off is received on any open questions blocking Phase 01 (`OQ-001`, `OQ-003`, `OQ-004`).
