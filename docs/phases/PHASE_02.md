# Phase 02 — Database Schema, Migrations & Core Domain Models

**Related**: [DATABASE_DESIGN](../engineering/DATABASE_DESIGN.md) · [API_SPEC](../engineering/API_SPEC.md)

## 1. Scope
Author the Prisma schema for all MVP entities, configure PostgreSQL full-text search (`tsvector` + GIN index) and case-insensitive unique indexes, and create deterministic test seed helpers.

## 2. Prerequisites
- **Phase 00** complete and **Phase 01** Docker PostgreSQL + `apps/api` skeleton running.

## 3. Tasks
1. Write `prisma/schema.prisma` for `User`, `Session`, `Workspace`, `Page`, `PageLink`, `Tag`, `PageTag`, `Collection`, `CollectionPage`, and `PageRevision`.
2. Add custom SQL migration for `pages.search_vector` (`tsvector` generated column or trigger with weight `A` on `title` and `B` on `content_text`), `GIN (search_vector)`, and `UNIQUE (workspace_id, lower(name))` on `tags` and `collections`.
3. Configure `PrismaService` in `apps/api` with clean shutdown hooks.
4. Create development seed script (`prisma/seed.ts`) for local verification.

## 4. Deliverables
- `prisma/schema.prisma` and initial SQL migrations.
- `PrismaService` and idempotent seed script.

## 5. Acceptance Criteria
- `prisma migrate deploy` succeeds on a clean PostgreSQL 16 database.
- Schema contains zero deferred tables (no collaboration, AI, vector, or attachment tables).
- `search_vector` updates automatically on `pages` insert/update.

## 6. Tests
- Integration test verifying `search_vector` generation, cascade deletes, and unique constraints (`users.email`, `workspaces.owner_id`, `page_links(source_page_id, target_page_id)`).

## 7. Risks & Mitigations
- *Risk*: Prisma `Unsupported("tsvector")` requires raw SQL in migrations.
- *Mitigation*: Maintain `search_vector` via explicit SQL in Prisma migration + `$queryRaw` in `DiscoveryModule`.

## 8. Non-Goals
- No API endpoints or UI changes.

## 9. Exit Gate & Implementation Status
- **Completed and verified (against local Homebrew PostgreSQL 14.20)**:
  - `apps/api/prisma/schema.prisma` with all 10 MVP entities (`User`, `Session`, `Workspace`, `Page`, `PageLink`, `Tag`, `PageTag`, `Collection`, `CollectionPage`, `PageRevision`) and zero deferred tables.
  - `apps/api/prisma/migrations/0001_init_mvp_schema/migration.sql` with `pages.search_vector` generated `tsvector` column (Weight A `title`, Weight B `content_text`), `GIN (search_vector)` index, and case-insensitive unique indexes on `tags` and `collections`.
  - `PrismaService` & `PrismaModule` integrated in `apps/api` with `OnModuleInit` / `OnModuleDestroy` and `enableShutdownHooks()` (unit tests passing).
  - Idempotent `apps/api/prisma/seed.ts` verified across consecutive runs.
  - Isolated DB integration suite (`apps/api/test/database.integration.spec.ts`, 5/5 passing) verifying FTS generation/updates, cascades/`SetNull`, unique constraints, case-insensitive tag/collection uniqueness, and seed idempotency.
- **Implemented but not verified on PostgreSQL 16**:
  - Docker daemon was unavailable on the host, so verification ran against local Homebrew PostgreSQL 14.20 (`tavlo_dev` and `tavlo_test`). Clean migration on PostgreSQL 16 (`docker-compose.yml`) remains to be confirmed when Docker is started.
- **Blocked / Not started**: None within Phase 02 scope.
