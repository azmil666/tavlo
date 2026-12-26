# Testing Strategy — Tavlo MVP

**Related**: [ROADMAP](./ROADMAP.md) · [SECURITY](./SECURITY.md) · [PHASE_12](../phases/PHASE_12.md)

---

## 1. Testing Pyramid & Proposed Tooling
*(Note: Test runners are proposed and not yet installed.)*
- **Unit Tests**: TypeScript unit runner (Vitest or Jest) for pure domain logic.
- **Integration / API Tests**: NestJS testing module + Supertest against a dedicated PostgreSQL test database (testing real Prisma queries, FTS `tsvector`, transactions, and `HttpOnly` cookie auth).
- **End-to-End (E2E) Tests**: Playwright driving Chromium against the running web + API stack.
- **Accessibility & Visual Checks**: `@axe-core/playwright` automated WCAG checks on key routes + responsive viewport tests (mobile `375px`, desktop `1440px`).

---

## 2. Coverage Requirements by Layer

| Layer | What Must Be Tested |
| :--- | :--- |
| **Domain / Pure Unit** | TipTap JSON -> `contentText` extractor; `internalLink` extractor; tree cycle detector; related-page scoring & reason generator; DTO validators. |
| **API Integration** | Auth register/login/logout/me; `401` on unauthenticated calls; IDOR cross-user `404`/`403` isolation; `409` autosave version conflict; FTS ranking & deleted-page exclusion; backlink sync; revision throttled create & restore. |
| **Playwright E2E** | 1. Register -> starter workspace -> reload persists session -> logout (`phase03.auth.spec.ts`).<br>2. Create nested pages -> rename -> move -> delete -> restore from Trash (`phase04.pages.spec.ts`).<br>3. Write formatted blocks -> autosave (`Saved` banner status) -> reload verifies persistence (`phase05.editor.spec.ts`).<br>4. Insert `[[` link -> create target page -> rename target -> verify backlink (`phase06.linking.spec.ts`).<br>5. Open Local Graph -> toggle 1/2 hops -> navigate (`phase07.graph.spec.ts`).<br>6. Tag & collect pages -> browse tag/collection -> `Cmd+K` search -> open result (`phase12.journey6.spec.ts`, plus `phase08`/`phase09`).<br>7. Edit -> create revision -> edit -> restore revision (`phase11.revisions.spec.ts`). |

---

## 3. CI Quality Gates
Every pull request / phase exit gate requires:
1. `typecheck` passes with zero errors.
2. `lint` passes with zero errors.
3. Unit + Integration test suites pass against real PostgreSQL.
4. Playwright E2E suite passes on critical user journeys (Phase 12+).
