# Repository Structure — Tavlo (Planned)

**Related**: [ARCHITECTURE](./ARCHITECTURE.md) · [OPEN_QUESTIONS](../decisions/OPEN_QUESTIONS.md) · [PHASE_00](../phases/PHASE_00.md)

---

## 1. Current State
The repository currently contains only documentation (`README.md`, `AGENTS.md`, `docs/`) and agent configuration (`.agents/`, `.codex/`, `.impeccable/`, `skills-lock.json`).

---

## 2. Planned Monorepo Layout (Phase 01 Bootstrap)
Package manager (`pnpm` vs. `npm` workspaces) is marked `OPEN` in [OPEN_QUESTIONS.md](../decisions/OPEN_QUESTIONS.md).

```text
tavlo/
├── apps/
│   ├── web/                  # React + TypeScript + Vite + Tailwind + TipTap
│   │   ├── src/
│   │   │   ├── app/          # Router, providers, auth guard
│   │   │   ├── components/   # Editorial UI primitives & workspace chrome
│   │   │   ├── features/     # auth, pages, editor, graph, search, taxonomy, revisions
│   │   │   ├── lib/          # API client, formatting helpers
│   │   │   └── styles/       # Design tokens & Tailwind config
│   │   └── index.html
│   └── api/                  # NestJS REST API
│       ├── prisma/           # schema.prisma & migrations/
│       └── src/
│           ├── common/       # Guards, filters, rate-limiters, health
│           ├── modules/      # auth, workspace, pages, links, taxonomy, discovery
│           └── main.ts
├── packages/
│   └── shared/               # Shared TypeScript types, TipTap JSON schemas, error codes
├── e2e/                      # Playwright E2E test suite
├── docs/                     # Product, engineering, decisions, and phase docs
├── docker-compose.yml        # Local PostgreSQL service
├── .env.example
├── AGENTS.md
└── README.md
```
