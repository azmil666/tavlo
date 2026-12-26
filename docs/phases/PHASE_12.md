# Phase 12 — Security Hardening, Accessibility & End-to-End Test Suite

**Related**: [SECURITY](../engineering/SECURITY.md) · [TESTING_STRATEGY](../engineering/TESTING_STRATEGY.md) · [ACCESSIBILITY_AND_RESPONSIVE](../product/ACCESSIBILITY_AND_RESPONSIVE.md)

## 1. Scope
Conduct a comprehensive security, accessibility, and responsive audit across all MVP features, and complete the full Playwright E2E regression suite.

## 2. Prerequisites
- **Phases 01 through 11** complete.

## 3. Tasks
1. **Security Audit**: Verify `helmet` headers & CSP, strict CORS, CSRF checks, auth rate-limiting, IDOR isolation across every endpoint, TipTap external URL scheme sanitization, and zero sensitive data in logs.
2. **Accessibility Audit**: Run `@axe-core/playwright` across `/`, `/login`, `/register`, `/app/pages/:id`, `/app/graph`, `/app/search`, `/app/collections`, `/app/trash`, `/app/settings`; verify keyboard-only navigation and screen-reader landmarks.
3. **Responsive Audit**: Test mobile (`375px`), tablet (`768px`), and desktop (`1440px`) viewports for overflow, touch targets, and drawer behavior.
4. **Full E2E Suite**: Implement and stabilize all 7 core Playwright journeys from `TESTING_STRATEGY.md` in CI.

## 4. Deliverables
- Security & A11y remediation fixes.
- Full passing Playwright E2E + Axe test suite in CI.

## 5. Acceptance Criteria
- Zero critical/serious Axe accessibility violations on audited routes.
- All IDOR and auth security integration tests pass.
- All 7 Playwright E2E journeys pass consistently in CI.

## 6. Tests
- Full unit, integration, and Playwright E2E + Axe suite run.

## 7. Risks & Mitigations
- *Risk*: Flaky E2E tests due to autosave debounce timing.
- *Mitigation*: Assert on visible `Saved` status indicator before reloading in E2E tests rather than arbitrary `sleep`.

## 8. Non-Goals
- No new product features or post-MVP scope additions.

## 9. Exit Gate
All security checks, accessibility checks, and full CI test suites pass cleanly.

## 10. Implementation Status
- **Milestone 0 (Baseline Audit & Gap Analysis)**: Completed (read-only audit).
- **Milestone 1 (Security Hardening & Verification)**: Completed and verified:
  - Implemented shared bounded sliding-window rate limiter (`SlidingWindowRateLimiter`, `10,000` max entries, timer-free expired-entry pruning, genuine LRU eviction) backing both `AuthRateLimitGuard` (`AUTH_RATE_LIMIT_MAX`, default `10`/60s) and global `ApiRateLimitGuard` (`API_RATE_LIMIT_MAX`, default `120`/60s, excluding `GET /api/v1/health` and `@StrictAuthRateLimit()` routes).
  - Expanded `security.integration.spec.ts` for Helmet CSP/Referrer-Policy headers, strict CORS allowlist non-reflection, CSRF `Referer` fallback and safe `GET` behavior, `/auth/register` + `/auth/login` `429` rate limiting, and general `API_RATE_LIMIT_MAX` enforcement with `/health` exclusion.
  - Expanded `pages.integration.spec.ts` for cross-user IDOR isolation across `POST /pages` (foreign `parentPageId` & spoofed `workspaceId`), `PATCH`, `POST .../move`, `DELETE`, and `POST .../restore`.
- **Milestone 2 (Accessibility & Responsive Hardening)**: Completed and verified:
  - **Routes & Viewports Audited**: `/`, `/login`, `/register`, `/app/pages/:id`, `/app/graph`, `/app/search`, `/app/collections`, `/app/tags/:id`, `/app/trash`, and `/app/settings` across `375px` (mobile), `768px` (tablet), and `1440px` (desktop).
  - **Axe Results (Before -> After)**: Resolved `aria-prohibited-attr` (serious, found on `/app/graph` loading state and present across 15 loading-skeleton `<div>`s in 13 components) by adding `role="status"` (and scoping Playwright autosave selectors in `phase05`, `phase06`, `phase07` to `page.getByRole('banner').getByRole('status')`), and resolved `page-has-heading-one` (moderate, during `/app/pages/:id` loading state) by adding a loading-state `<h1 className="sr-only">`. Post-remediation: **0 critical, 0 serious, 0 moderate, 0 minor** Axe violations across all 10 routes × 3 viewports and open drawers.
  - **Keyboard, Screen-Reader & Responsive Fixes**: Added `Tab`/`Shift+Tab` focus-trap wrapping (reusing `getFocusableElements` from `Dialog.tsx`), `inert` + `aria-hidden` background isolation, mutual drawer exclusion, `Escape`-key dismissal, `40px × 40px` close buttons, and focus-into-drawer / focus-restoration-on-close for `leftDrawerMobile` and `rightDrawerMobile` in `WorkspaceShellPage.tsx`. Zero horizontal overflow (`scrollWidth <= clientWidth`) verified across all 10 routes × 3 viewports.
  - **Tests Added/Updated**: `e2e/tests/phase12.a11y-responsive.spec.ts` (3 Playwright tests covering all 10 routes × 3 viewports, `/login` keyboard validation, and `768px`/`375px` drawer focus trapping, background `inert` isolation, Axe while open, and focus restoration); `phase05.editor.spec.ts`, `phase06.linking.spec.ts`, and `phase07.graph.spec.ts` autosave status selectors scoped to `banner`.
- **Milestone 3 (E2E Stabilization & Core User Journeys)**: Completed and verified:
  - Removed all 6 arbitrary `waitForTimeout(1200)` calls (`phase05.editor.spec.ts`: 1, `phase06.linking.spec.ts`: 3, `phase07.graph.spec.ts`: 2) and synchronized autosave via deterministic `page.getByRole('banner').getByRole('status')` (`Saved`) assertions.
  - Added integrated Journey 6 E2E spec (`e2e/tests/phase12.journey6.spec.ts`) covering tag creation & assignment, collection creation & assignment, browsing both `/app/tags/:id` and `/app/collections/:id`, opening Command Palette via `ControlOrMeta+k`, searching, and navigating to the target page.
  - Verified all 7 core journeys and ran the full Playwright E2E suite (32 tests) 3 consecutive times with 0 failures.
- **Milestone 4 (CI Workflow & Final Acceptance)**: Pending.
- **Milestone 3 (E2E Stabilization & Core User Journeys)**: Completed and verified:
  - Removed all 6 arbitrary `waitForTimeout(1200)` calls (`phase05.editor.spec.ts`: 1, `phase06.linking.spec.ts`: 3, `phase07.graph.spec.ts`: 2) and synchronized autosave via deterministic `page.getByRole('banner').getByRole('status')` (`Saved`) assertions.
  - Added integrated Journey 6 E2E spec (`e2e/tests/phase12.journey6.spec.ts`) covering tag creation & assignment, collection creation & assignment, browsing both `/app/tags/:id` and `/app/collections/:id`, opening Command Palette via `ControlOrMeta+k`, searching, and navigating to the target page.
  - Verified all 7 core journeys and ran the full Playwright E2E suite (32 tests) 3 consecutive times with 0 failures.
- **Milestone 4 (CI Workflow & Final Acceptance)**: Pending.
- **Milestone 4 (CI Workflow & Final Acceptance)**: Pending.
