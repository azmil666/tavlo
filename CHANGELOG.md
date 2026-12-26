# Changelog

All notable changes to **Tavlo** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). No formal tagged releases have been published yet; all implemented work is tracked under `[Unreleased]`.

## [Unreleased]

### Added
- **Documentation & Repository Presentation**: Rewrote `README.md` with Playwright-captured application screenshots (`docs/screenshots/`), architecture overview, setup instructions, and environment reference; added `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `SUPPORT.md`, `CHANGELOG.md`, and GitHub issue/PR templates.
- **Staging & Containers (Phase 13)**: Multi-stage production Dockerfiles (`apps/api/Dockerfile`, `apps/web/Dockerfile` on `nginx:1.30.9-alpine`), `docker-compose.prod.yml`, Nginx template configuration, `TRUST_PROXY_HOPS` support, and Render Free staging Blueprint (`render.yaml`).
- **Security, Accessibility & CI (Phase 12)**: Bounded in-memory rate-limit store for auth and general API endpoints, Axe + keyboard drawer accessibility hardening, stabilized core-journey Playwright E2E suite, and GitHub Actions CI workflow (`.github/workflows/ci.yml`).
- **Page Revisions & History (Phase 11)**: Automatic 5-minute throttled revision snapshots, manual checkpoints, 50-revision per-page retention pruning, and non-destructive restore flow.
- **Related-Page Suggestions (Phase 10)**: Explainable rule-based scoring engine combining shared tags, shared collections, two-hop graph bridges, and PostgreSQL lexical overlap.
- **Full-Text Search & Command Palette (Phase 09)**: Workspace-scoped PostgreSQL `tsvector` + GIN search API, highlighted snippet rendering, dedicated `/app/search` view, and global `Cmd+K` / `Ctrl+K` Command Palette.
- **Tags & Collections (Phase 08)**: Workspace-scoped tags and collections APIs, inline page metadata strip, and browse views (`/app/collections`, `/app/tags/:id`).
- **Local Knowledge Graph (Phase 07)**: Bounded 1-hop/2-hop BFS graph endpoint, lazy-loaded Cytoscape.js canvas, synchronized accessible Connections List, and `/app/graph` explorer.
- **Internal Linking & Backlinks (Phase 06)**: `[[` link insertion in TipTap, transactional `PageLink` extraction/sync, and incoming backlinks panel.
- **Rich-Text Editor & Autosave (Phase 05)**: TipTap editor with optimistic-concurrency versioned autosave.
- **Nested Pages & Auth Foundation (Phases 01–04)**: `pnpm` monorepo, PostgreSQL + Prisma schema, Argon2 + `HttpOnly` cookie-session authentication, personal workspace provisioning, nested sidebar page tree, and Trash/restore.

### Changed
- **Visual Identity & Auth Redesign**: Replaced the marketing, workspace, and authentication branding with the unified pixel-inspired `tavlo` wordmark (`TavloWordmark`), added pixel-art open-book favicons, updated the landing page showcase with custom painterly illustrations, and redesigned `/login` and `/register` with warm-ivory editorial panels (`AuthShell`) and custom study backdrop artwork.
