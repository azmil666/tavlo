# Engineering Roadmap — Tavlo MVP

**Related**: [PHASE_00](../phases/PHASE_00.md)–[PHASE_13](../phases/PHASE_13.md) · [PRD](../product/PRD.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md)

---

## 1. Delivery Principles
- **Sequential Integrity**: Each phase has explicit prerequisites and an exit gate. Do not build features ahead of their foundation (e.g., no backlinks before TipTap JSON + PageLink extraction).
- **No Unfounded Timelines**: Effort/calendar durations are intentionally omitted until team velocity and Phase 00 spike outcomes are known.
- **MVP Boundary**: Phases 00–13 deliver the complete MVP. Post-MVP items (attachments/S3, collaboration, AI, semantic search, database views, native mobile) are excluded.

---

## 2. Phase Dependency Graph

```text
Phase 00 (Documentation & Alignment)
   ├──> Phase 01 (Monorepo Bootstrap, Design System & App/Marketing Shell)
   └──> Phase 02 (DB Schema & Prisma Migrations) [uses Docker PostgreSQL from Phase 01]
           └──> Phase 03 (Auth, Sessions & Personal Workspace)
                   └──> Phase 04 (Nested Pages & Sidebar Tree) [also depends on Phase 01]
                           ├──> Phase 05 (TipTap Editor & Autosave)
                           │       ├──> Phase 06 (Internal Links & Backlinks)
                           │       │       └──> Phase 07 (Graph Spike + Local Knowledge Graph)
                           │       ├──> Phase 09 (PostgreSQL FTS & Cmd+K) [also depends on Phase 08 for filters]
                           │       └──> Phase 11 (Basic Page Revisions)
                           └──> Phase 08 (Tags & Collections)
                                   ├──> Phase 09 (PostgreSQL FTS & Cmd+K)
                                   └──> Phase 10 (Related-Page Suggestions) [depends on 06, 08, 09]

Phases 01–11 ──> Phase 12 (Security Hardening, A11y & E2E Suite) ──> Phase 13 (Deployment & Ops)
```

---

## 3. Milestone Summary
| Milestone | Phases | Outcome | Status |
| :--- | :--- | :--- | :--- |
| **M0: Documentation** | 00 | Coherent, audited specs, design system, and open questions log. | Completed (Phase 00) |
| **M1: Foundation** | 01, 02, 03 | Monorepo, design tokens, DB schema, authenticated personal workspace. | Completed (Phases 01–03) |
| **M2: Core Writing** | 04, 05, 11 | Nested page tree, TipTap editor, reliable autosave, and page revisions. | Completed (Phases 04, 05, 11) |
| **M3: Connecting** | 06, 07 | Stable `[[` internal links, backlinks panel, and interactive local graph. | Completed (Phases 06–07) |
| **M4: Organising & Discovering** | 08, 09, 10 | Tags, collections, ranked PostgreSQL FTS, and explainable related pages. | Completed (Phases 08–10) |
| **M5: Production Ready** | 12, 13 | Security/A11y verification, full Playwright E2E suite, deployment & ops. | Phase 12 locally verified; Phase 13 Docker & Render staging config added (live verification pending) |
