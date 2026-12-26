# Tavlo

**Your ideas, connected.**

Tavlo is an English-first personal knowledge workspace built around four core workflows: **Writing**, **Organising**, **Connecting**, and **Discovering**. It pairs a structured rich-text editor with stable internal page links, automatic backlinks, an interactive local knowledge graph, and PostgreSQL full-text search—without the complexity of multi-player database suites.



![Tavlo landing page](docs/screenshots/landing-page.png)

---

## What is Tavlo?

Tavlo gives individuals a calm, private workspace to capture notes and rediscover how ideas relate over time. Every page lives inside a single personal workspace owned by the authenticated user, with links stored as stable page IDs so renaming or reorganizing pages never breaks connections.

---

## Key Features

### Structured Rich-Text Writing & Page History
Write with headings, lists, task checklists, quotes, and code blocks powered by TipTap, backed by versioned autosave (`expectedVersion` optimistic concurrency), nested page hierarchies, Trash with restore/permanent delete, and non-destructive revision history (automatic 5-minute throttled snapshots and manual checkpoints).

![Tavlo workspace editor](docs/screenshots/workspace-editor.png)

### Internal Links, Backlinks & Local Knowledge Graph
Type `[[` in the editor to link any page by stable `targetPageId`. Tavlo extracts and synchronizes `PageLink` edges automatically, surfaces incoming backlinks with context snippets, and renders an interactive 1-hop or 2-hop Cytoscape.js neighborhood alongside a keyboard-accessible **Connections** list.

![Tavlo local knowledge graph explorer](docs/screenshots/graph-explorer.png)

### Ranked Full-Text Search, Command Palette & Discovery
Search across your workspace using PostgreSQL `tsvector` + GIN indexing (`websearch_to_tsquery` with weighted title and body ranking), filter by tags or collections, jump anywhere with the global `Cmd+K` / `Ctrl+K` command palette, and inspect explainable rule-based **Related Pages** suggestions.

![Tavlo full-text search](docs/screenshots/search.png)

---

## Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite, React Router 7 |
| **Styling** | Tailwind CSS v4 |
| **Rich-Text Editor** | TipTap 2 (ProseMirror) |
| **Knowledge Graph** | Cytoscape.js |
| **Backend API** | NestJS 11 (Express 5, TypeScript) |
| **Database** | PostgreSQL 16 (`tsvector` + GIN full-text search) |
| **ORM & Migrations** | Prisma 6 |
| **Authentication & Security** | Argon2 password hashing, `HttpOnly` cookie sessions, CSRF origin/header guards, Helmet, rate limiting |
| **Testing** | Vitest, Testing Library, Jest, Supertest, Playwright, `@axe-core/playwright` |
| **Containers & Staging** | Multi-stage Docker (`node:22-slim`, `nginx:1.30.9-alpine`), Render Blueprint (`render.yaml`) |

---

## Architecture

Tavlo is structured as a `pnpm` monorepo with shared TypeScript contracts (`@tavlo/shared`), a NestJS REST API (`@tavlo/api`), and a React SPA (`@tavlo/web`).

```mermaid
flowchart LR
  Browser["Browser SPA (React + TipTap + Cytoscape.js)"] -->|Cookie Session + JSON| API["NestJS API (/api/v1)"]
  subgraph Modules["API Modules"]
    Auth["Auth & Workspace"]
    Pages["Pages, Links & Revisions"]
    Taxonomy["Tags & Collections"]
    Discovery["FTS Search & Related Pages"]
  end
  API --> Modules
  Modules --> Prisma["Prisma ORM"]
  Prisma --> PG["PostgreSQL 16 (Relational + tsvector/GIN)"]
```

- **Authentication & Isolation**: Sessions are stored server-side in PostgreSQL (`Session`) and sent via `HttpOnly` cookies. Every workspace, page, tag, collection, link, and revision query enforces `workspace.ownerId === currentUser.id`.
- **Link & Search Indexing**: Saving a page transactionally updates `Page`, extracts `internalLink` nodes to sync `PageLink` edges, optionally snapshots `PageRevision`, and updates PostgreSQL's generated `search_vector` column.

---

## Getting Started

### Prerequisites
- **Node.js** `22.x`
- **pnpm** `10.x` (repository uses `pnpm@10.29.3`)
- **Docker** (for local PostgreSQL 16 via `docker-compose.yml`)

### 1. Clone and install dependencies

```bash
git clone https://github.com/azmil666/tavlo.git
cd tavlo
pnpm install
```

### 2. Configure environment variables

Copy the example environment file and adjust values if needed:

```bash
cp .env.example .env
cp .env.example apps/api/.env
```

> By default, `docker-compose.yml` exposes PostgreSQL 16 on host port **`5433`** (`postgresql://tavlo:tavlo_dev_password@localhost:5433/tavlo_dev`) to avoid colliding with a system PostgreSQL instance on `5432`.

### 3. Start PostgreSQL and run migrations

```bash
docker compose up -d
pnpm --filter @tavlo/api prisma:generate
pnpm --filter @tavlo/api prisma:migrate:deploy
```

Optional seed script (creates sample developer data):

```bash
pnpm --filter @tavlo/api prisma:seed
```

### 4. Run the development servers

Start both API (`http://localhost:3001`) and Web (`http://localhost:5173`) concurrently:

```bash
pnpm dev
```

Or run them in separate terminals:

```bash
pnpm dev:api
pnpm dev:web
```

---

## Environment Variables

| Variable | Required | Purpose | Example |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | Yes | PostgreSQL connection string used by Prisma & API | `postgresql://tavlo:tavlo_dev_password@localhost:5433/tavlo_dev` |
| `PORT` | No | API listen port (defaults to `3001`) | `3001` |
| `NODE_ENV` | No | Runtime environment (`development`, `test`, `production`) | `development` |
| `FRONTEND_ORIGIN` | No | Allowed CORS/CSRF origin(s), comma-separated (defaults to `http://localhost:5173`) | `http://localhost:5173` |
| `TRUST_PROXY_HOPS` | No | Bounded Express `trust proxy` hop count (`0` by default) | `0` |
| `API_RATE_LIMIT_MAX` | No | General API requests allowed per 60s window per IP (defaults to `120`) | `120` |
| `AUTH_RATE_LIMIT_MAX` | No | Auth endpoint requests allowed per window per IP | `20` |
| `TEST_DATABASE_URL` | For integration tests | Dedicated PostgreSQL database URL for API integration tests | `postgresql://tavlo:tavlo_dev_password@127.0.0.1:5433/tavlo_test` |
| `VITE_API_URL` | No | Optional explicit API base URL for Vite dev/preview | `http://localhost:3001` |

---

## Project Structure

```text
tavlo/
├── apps/
│   ├── api/                 # NestJS REST API, Prisma schema, migrations, unit & integration tests
│   └── web/                 # React 19 + Vite SPA, Tailwind v4 design system, TipTap & Cytoscape UI
├── packages/
│   └── shared/              # Shared TypeScript DTOs, error codes, and domain constants
├── e2e/                     # Playwright end-to-end journeys & @axe-core/playwright accessibility suite
├── docs/
│   ├── decisions/           # Architectural decision records (DECISIONS.md) & open questions
│   ├── engineering/         # Architecture, DB design, API spec, security, testing, roadmap, deployment
│   ├── phases/              # Sequential implementation phase specs (PHASE_00 – PHASE_13)
│   ├── product/             # Product brief, PRD, user journeys, IA, screen specs
│   └── screenshots/         # Playwright-captured application screenshots
├── .github/                 # CI workflow, issue templates, pull request template
├── docker-compose.yml       # Local PostgreSQL 16 service (port 5433)
├── docker-compose.prod.yml  # Local production-container verification stack
└── render.yaml              # Render Free staging Blueprint (Web, API, PostgreSQL)
```

---

## Testing & Quality Checks

All quality checks can be run from the repository root:

```bash
pnpm format:check                      # Verify Prettier formatting
pnpm lint                              # Run ESLint across all packages
pnpm typecheck                         # Build @tavlo/shared and typecheck all workspaces
pnpm test                              # Run unit tests (shared, api, web)
pnpm --filter @tavlo/api test:integration  # Run PostgreSQL integration tests (requires TEST_DATABASE_URL)
pnpm test:e2e                          # Run Playwright E2E and Axe accessibility suite
pnpm build                             # Build shared, api, and web production bundles
```

Continuous integration is configured in [`.github/workflows/ci.yml`](.github/workflows/ci.yml) to run `prisma:generate`, `prisma:migrate:deploy`, `typecheck`, `lint`, `format:check`, `build`, unit tests, PostgreSQL integration tests, and the Playwright + Axe E2E suite on pushes and pull requests to `main`.

---

## Deployment

Tavlo includes multi-stage Docker builds (`apps/api/Dockerfile`, `apps/web/Dockerfile`), a local production Compose stack (`docker-compose.prod.yml`), and a **staging** Render Blueprint (`render.yaml`):

- **Staging Web**: [https://tavlo-staging-web.onrender.com](https://tavlo-staging-web.onrender.com)
- **Staging API**: [https://tavlo-staging-api.onrender.com](https://tavlo-staging-api.onrender.com)
- **Staging Database**: Render Free PostgreSQL

> **Staging limitations**: On Render's Free tier, web services spin down after inactivity (causing cold-start latency on the first request) and Free PostgreSQL databases expire after 30 days. Tavlo does not currently have a production deployment. See [DEPLOYMENT_AND_OPERATIONS.md](docs/engineering/DEPLOYMENT_AND_OPERATIONS.md) for container and migration details.

---

## Roadmap

| Milestone | Scope | Status |
| :--- | :--- | :--- |
| **M0: Documentation** | Product, architecture, DB, API, and design specs (Phase 00) | Completed |
| **M1: Foundation** | Monorepo, design system, Prisma schema, auth & workspace provisioning (Phases 01–03) | Completed |
| **M2: Core Writing** | Nested page tree, TipTap editor, autosave, and page revisions (Phases 04, 05, 11) | Completed |
| **M3: Connecting** | `[[` internal links, backlinks, and Cytoscape local graph (Phases 06–07) | Completed |
| **M4: Organising & Discovering** | Tags, collections, PostgreSQL FTS, `Cmd+K` palette, related pages (Phases 08–10) | Completed |
| **M5: Hardening & Staging** | Security/A11y/E2E & CI (Phase 12); Docker & Render staging config (Phase 13) | Phase 12 locally verified; Phase 13 staging verification in progress |

See [ROADMAP.md](docs/engineering/ROADMAP.md) and [PHASE_13.md](docs/phases/PHASE_13.md) for detailed status and exit gates.

---

## Contributing

Contributions are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) before opening a pull request, and follow our [Code of Conduct](CODE_OF_CONDUCT.md).

- Report bugs or request features via [GitHub Issues](https://github.com/azmil666/tavlo/issues).
- For usage questions and support resources, see [SUPPORT.md](SUPPORT.md).
- For security vulnerabilities, please follow [SECURITY.md](SECURITY.md) rather than opening a public issue.

---

## License

[MIT License](LICENSE).
