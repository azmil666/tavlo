# AGENTS.md — Tavlo Engineering & Documentation Guide

This file defines the working rules for AI agents and engineers contributing to **Tavlo**.

## 1. Repository State & Authority
- **Current State**: Pre-implementation documentation phase. Only `.agents/`, `.codex/`, `.impeccable/`, `skills-lock.json`, and `docs/` exist. Do not assume any `src/`, `package.json`, or database exists unless you verify it on disk.
- **Source of Truth**:
  - Product scope & requirements: [PRODUCT_BRIEF.md](./docs/product/PRODUCT_BRIEF.md) and [PRD.md](./docs/product/PRD.md)
  - Technical contracts: [ARCHITECTURE.md](./docs/engineering/ARCHITECTURE.md), [DATABASE_DESIGN.md](./docs/engineering/DATABASE_DESIGN.md), [API_SPEC.md](./docs/engineering/API_SPEC.md)
  - Open choices: [OPEN_QUESTIONS.md](./docs/decisions/OPEN_QUESTIONS.md)
  - Execution order: [ROADMAP.md](./docs/engineering/ROADMAP.md) and [docs/phases/](./docs/phases/PHASE_00.md)

## 2. Strict Scope Boundaries (MVP vs. Deferred)
Never implement, scaffold, or add schema/API fields for explicitly deferred features unless an approved decision promotes them:
- **In MVP**: Auth (`HttpOnly` cookie sessions), 1 personal workspace per user, nested pages, TipTap rich-text editor, reliable autosave, internal links (`targetPageId`), backlinks, local knowledge graph (depth 1–2), PostgreSQL FTS, tags, collections, explainable rule-based related-page suggestions, basic page revisions, security hardening, tests, and deployment.
- **Deferred (Do NOT include in MVP)**: Multi-user collaboration, shared workspaces, AI chat/generation, semantic/vector search, complex database/table/Kanban views, native mobile apps, offline multi-device sync, and file/image attachments (S3-compatible storage is reserved for when attachments are implemented).

## 3. Non-Negotiable Engineering Rules
1. **No Silent Decisions**: Any `OPEN` item in `OPEN_QUESTIONS.md` (such as Cytoscape.js vs. React Flow, package manager choice, or revision retention limits) must be resolved and recorded in `DECISIONS.md` before building against it.
2. **Contract Consistency**: API DTOs (`API_SPEC.md`), Prisma models (`DATABASE_DESIGN.md`), TipTap JSON schema (`EDITOR_SPEC.md`), and UI states (`SCREEN_SPECIFICATIONS.md`) must stay synchronized. Update docs alongside code changes.
3. **Owner-Only Authorization**: Every workspace, page, tag, collection, link, and revision query must enforce `workspace.ownerId === currentUser.id` (IDOR protection).
4. **Honest Reporting**: Never claim tests pass, builds succeed, or features exist without running and observing the actual command output.
5. **UI & Design Skills**: When implementing UI, consult the installed `.agents/skills/` (such as `impeccable`, `frontend-design`, `web-design-guidelines`, `emil-design-eng`, and `accessibility` guidelines) and adhere to [DESIGN_SYSTEM.md](./docs/product/DESIGN_SYSTEM.md) and [ACCESSIBILITY_AND_RESPONSIVE.md](./docs/product/ACCESSIBILITY_AND_RESPONSIVE.md).

## 4. Phase Execution Discipline
- Work sequentially through `PHASE_00.md` → `PHASE_13.md` (respecting the dependency graph in `ROADMAP.md`).
- Do not start a phase until its **Prerequisites** and the prior phase's **Exit Gate** are satisfied.
- Every feature PR/change must cover: happy path, validation/error states, empty/loading states, authorization checks, and automated tests per [TESTING_STRATEGY.md](./docs/engineering/TESTING_STRATEGY.md).
