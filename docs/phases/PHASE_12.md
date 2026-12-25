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
