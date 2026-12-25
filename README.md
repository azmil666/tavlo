# Tavlo

**Tavlo** is an English-first personal knowledge management (PKM) web application built around four pillars: **Writing**, **Organising**, **Connecting**, and **Discovering**.

Its core differentiator is helping individuals connect pages and rediscover information through **stable internal links**, **backlinks**, **local knowledge graph exploration**, and **fast full-text search**—without the bloat of a full Notion clone.

> **Status**: Phases 00–06 complete and verified (monorepo foundation, design system, PostgreSQL/Prisma schema, cookie-session authentication & workspace provisioning, nested page tree & Trash, TipTap rich-text editor & autosave, and `[[` internal linking & backlinks). Phase 07 (local knowledge graph) is next.

---

## Workspace Commands

```bash
pnpm install        # Install workspace dependencies
pnpm dev            # Run API (:3001) and Web (:5173) concurrently
pnpm build          # Build shared, api, and web packages
pnpm typecheck      # Type-check all workspaces
pnpm lint           # Run ESLint across workspace
pnpm format:check   # Verify Prettier formatting
pnpm test           # Run Vitest (shared, web) and Jest (api) unit tests
pnpm test:e2e       # Run Playwright + Axe accessibility E2E suite
```

---

## Visual & Product Direction

- **Aesthetic**: Japanese-inspired editorial design translated into a modern English productivity application (warm ivory/washi surfaces, ink charcoal text, deep indigo primary actions, muted vermilion accents, antique gold highlights, refined serif display headings paired with readable sans-serif UI).
- **Marketing vs. Workspace**: The marketing site is expressive and editorial; the workspace is restrained, calm, and optimized for sustained reading and writing.

---

## Proposed Technology Stack (Pre-Implementation)

| Layer | Proposed Choice | Status |
| :--- | :--- | :--- |
| Frontend | React + TypeScript + Vite | Proposed |
| Styling | Tailwind CSS | Proposed |
| Rich-Text Editor | TipTap (ProseMirror-based) | Proposed |
| Graph Visualization | Cytoscape.js **or** React Flow | **OPEN** (pending pre-Phase 07 prototype) |
| Backend API | NestJS (REST API, TypeScript) | Proposed |
| Database | PostgreSQL (with `tsvector` + GIN FTS) | Proposed |
| ORM / Migrations | Prisma | Proposed |
| Authentication | Server-managed sessions via `HttpOnly` cookies | Proposed |
| Object Storage | S3-compatible storage (when attachments are added) | Post-MVP / Deferred |
| Testing | TypeScript unit/integration runner (e.g., Vitest/Jest) + Playwright E2E | Proposed |

---

## Documentation Index

### Root & Governance
- [AGENTS.md](./AGENTS.md) — Engineering conventions, agent rules, and scope boundaries.
- [DECISIONS.md](./docs/decisions/DECISIONS.md) — Approved and proposed architectural/product decisions.
- [OPEN_QUESTIONS.md](./docs/decisions/OPEN_QUESTIONS.md) — Unresolved choices, missing source artifacts, and proposals.

### Product Documentation (`docs/product/`)
- [PRODUCT_BRIEF.md](./docs/product/PRODUCT_BRIEF.md) — Vision, target user, four pillars, MVP vs. deferred scope.
- [PRD.md](./docs/product/PRD.md) — Detailed functional requirements, acceptance criteria, and edge cases.
- [USER_JOURNEYS.md](./docs/product/USER_JOURNEYS.md) — End-to-end user flows across auth, writing, linking, graph, and search.
- [INFORMATION_ARCHITECTURE.md](./docs/product/INFORMATION_ARCHITECTURE.md) — Sitemap, workspace hierarchy, URLs, and navigation model.
- [SCREEN_SPECIFICATIONS.md](./docs/product/SCREEN_SPECIFICATIONS.md) — Screen-by-screen layouts, states (loading/empty/error), and interactions.
- [DESIGN_SYSTEM.md](./docs/product/DESIGN_SYSTEM.md) — Color palette, typography, spacing, paper/textile accents, and component tokens.
- [ACCESSIBILITY_AND_RESPONSIVE.md](./docs/product/ACCESSIBILITY_AND_RESPONSIVE.md) — WCAG 2.1 AA targets, keyboard navigation, and responsive breakpoints.

### Engineering Documentation (`docs/engineering/`)
- [ROADMAP.md](./docs/engineering/ROADMAP.md) — Delivery sequence, phase dependency graph, and milestone gates.
- [ARCHITECTURE.md](./docs/engineering/ARCHITECTURE.md) — System boundaries, request lifecycle, and module responsibilities.
- [DATABASE_DESIGN.md](./docs/engineering/DATABASE_DESIGN.md) — Logical & physical PostgreSQL/Prisma data model for MVP.
- [API_SPEC.md](./docs/engineering/API_SPEC.md) — REST endpoints, DTOs, status codes, and error envelope.
- [EDITOR_SPEC.md](./docs/engineering/EDITOR_SPEC.md) — TipTap schema, internal link nodes, autosave, and conflict handling.
- [GRAPH_AND_LINKING.md](./docs/engineering/GRAPH_AND_LINKING.md) — Link extraction, backlinks, local graph traversal, and library evaluation.
- [SEARCH_AND_DISCOVERY.md](./docs/engineering/SEARCH_AND_DISCOVERY.md) — PostgreSQL FTS indexing, ranking, snippets, and rule-based suggestions.
- [SECURITY.md](./docs/engineering/SECURITY.md) — Session security, CSRF, XSS, IDOR prevention, and rate limiting.
- [TESTING_STRATEGY.md](./docs/engineering/TESTING_STRATEGY.md) — Unit, integration, contract, and Playwright E2E strategy.
- [DEPLOYMENT_AND_OPERATIONS.md](./docs/engineering/DEPLOYMENT_AND_OPERATIONS.md) — Environments, Docker/runtime topology, backups, and observability.
- [REPOSITORY_STRUCTURE.md](./docs/engineering/REPOSITORY_STRUCTURE.md) — Planned monorepo layout and workspace conventions.

### Implementation Phases (`docs/phases/`)
- [PHASE_00.md](./docs/phases/PHASE_00.md) — Documentation Alignment & Pre-Implementation Readiness
- [PHASE_01.md](./docs/phases/PHASE_01.md) — Design System, Marketing Shell & App Layout Foundation
- [PHASE_02.md](./docs/phases/PHASE_02.md) — Database Schema, Migrations & Core Domain Models
- [PHASE_03.md](./docs/phases/PHASE_03.md) — Authentication, Sessions & Personal Workspace Provisioning
- [PHASE_04.md](./docs/phases/PHASE_04.md) — Workspace Navigation, Nested Pages & Tree Management
- [PHASE_05.md](./docs/phases/PHASE_05.md) — Structured Rich-Text Editor & Reliable Autosave
- [PHASE_06.md](./docs/phases/PHASE_06.md) — Internal Linking & Backlinks
- [PHASE_07.md](./docs/phases/PHASE_07.md) — Local Knowledge Graph Exploration
- [PHASE_08.md](./docs/phases/PHASE_08.md) — Tags, Collections & Organization
- [PHASE_09.md](./docs/phases/PHASE_09.md) — PostgreSQL Full-Text Search & Command Palette
- [PHASE_10.md](./docs/phases/PHASE_10.md) — Explainable Rule-Based Related-Page Suggestions
- [PHASE_11.md](./docs/phases/PHASE_11.md) — Basic Page Revisions & History
- [PHASE_12.md](./docs/phases/PHASE_12.md) — Security Hardening, Accessibility & End-to-End Test Suite
- [PHASE_13.md](./docs/phases/PHASE_13.md) — Deployment, Observability & Production Readiness
