# Phase 01 — Design System, Marketing Shell & App Layout Foundation

**Related**: [DESIGN_SYSTEM](../product/DESIGN_SYSTEM.md) · [SCREEN_SPECIFICATIONS](../product/SCREEN_SPECIFICATIONS.md) · [ACCESSIBILITY_AND_RESPONSIVE](../product/ACCESSIBILITY_AND_RESPONSIVE.md)

## 1. Scope
Bootstrap the monorepo skeleton (`apps/web`, `apps/api`, `packages/shared`, `e2e`) and local PostgreSQL Docker setup, implement Tavlo's Japanese-inspired editorial design tokens in Tailwind CSS, build accessible UI primitives, create the public Marketing Landing Page (`/`), and scaffold the 3-zone responsive Workspace shell (`/app`).

## 2. Prerequisites
- **Phase 00** complete.
- Resolve `OQ-001` (any remaining external report/blueprint), `OQ-003` (package manager), and `OQ-004` (test runner) and record in `DECISIONS.md`.

## 3. Tasks
1. Initialize workspace manifests (`apps/web`, `apps/api`, `packages/shared`, `e2e`) with TypeScript strict mode, ESLint, Prettier, `docker-compose.yml` (PostgreSQL 16), `.env.example`, and `GET /api/v1/health`.
2. Configure Tailwind CSS tokens (`--bg-canvas: #FAF7F2`, `--bg-cream: #F7F4EC`, `--bg-surface: #F3EFE6`, `--bg-indigo-band: #253B48`, `--text-primary: #1C1B19`, `--accent-indigo: #223A5E`, `--accent-vermilion: #B84A39`, `--accent-gold: #B08D57`) and typography (serif display, sans UI, mono).
3. Build accessible UI primitives (Button, Input, Dialog/Modal with focus trap, Toast/Alert, Skeleton, EmptyState).
4. Build Marketing Landing Page (`/`) featuring the four pillars (Writing, Organising, Connecting, Discovering), `Pause motion` toggle, and auth CTAs.
5. Build responsive 3-zone Workspace shell (collapsible Left Sidebar, Fluid Main Canvas, collapsible Right Context Panel, mobile slide-over drawers).

## 4. Deliverables
- Tailwind theme + CSS token definitions.
- Reusable UI primitive library in `apps/web/src/components/`.
- `/` Marketing page and `/app` layout shell (with placeholder content).

## 5. Acceptance Criteria
- All text/background combinations meet WCAG 2.1 AA contrast (>= 4.5:1 body, >= 3:1 large/UI).
- Zero horizontal overflow at `375px` (mobile) and `1440px` (desktop).
- Reduced motion media query respected on all transitions.

## 6. Tests
- Component unit tests for Dialog focus trap & keyboard `Esc` close.
- Playwright responsive + `@axe-core/playwright` accessibility check on `/` and `/app` shell.

## 7. Risks & Mitigations
- *Risk*: Custom serif/sans webfont loading causes Cumulative Layout Shift (CLS).
- *Mitigation*: Use `font-display: swap` with metric-matched fallback fonts.

## 8. Non-Goals
- No real authentication, API data, or TipTap editor integration yet.

## 9. Exit Gate
Design system tokens, marketing page, and responsive 3-zone shell pass accessibility and viewport checks.
