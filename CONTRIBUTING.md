# Contributing to Tavlo

Thank you for your interest in contributing to **Tavlo**. This guide outlines the workflow for reporting issues, proposing improvements, and submitting pull requests.

## Before You Start

- Read [README.md](README.md) for architecture and local setup instructions.
- Review [AGENTS.md](AGENTS.md) and [ROADMAP.md](docs/engineering/ROADMAP.md) to understand MVP boundaries and engineering conventions.
- For significant changes or new capabilities, open an issue first to align on scope before writing code.

## Local Development Setup

1. Fork the repository on GitHub (`https://github.com/azmil666/tavlo`) and clone your fork:

   ```bash
   git clone https://github.com/<your-username>/tavlo.git
   cd tavlo
   ```

2. Install dependencies with `pnpm` (`10.x` on Node.js `22.x`):

   ```bash
   pnpm install
   ```

3. Start PostgreSQL 16 and prepare the database:

   ```bash
   cp .env.example .env
   cp .env.example apps/api/.env
   docker compose up -d
   pnpm --filter @tavlo/api prisma:generate
   pnpm --filter @tavlo/api prisma:migrate:deploy
   ```

4. Start the development servers:

   ```bash
   pnpm dev
   ```

## Branch Naming

Create a focused branch from `main` using a descriptive prefix:

- `feat/<short-topic>` — new functionality or UI enhancements
- `fix/<short-topic>` — bug fixes
- `docs/<short-topic>` — documentation updates
- `test/<short-topic>` — test coverage or E2E stability improvements

## Code Style & Quality Checks

Tavlo uses Prettier, ESLint, and strict TypeScript across all workspace packages. Before opening a pull request, run:

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

If your changes touch backend database queries, API routes, or frontend user flows, also run:

```bash
pnpm --filter @tavlo/api test:integration
pnpm test:e2e
```

## Pull Request Expectations

- Keep pull requests focused on a single concern.
- Update relevant documentation under `docs/` if your change alters API contracts, database models, or setup steps.
- Include unit/integration/E2E test coverage for behavioral changes (happy path, validation/error states, and owner-only authorization where applicable).
- Attach screenshots or screen recordings for UI changes.
- Complete the checklist in [`.github/pull_request_template.md`](.github/pull_request_template.md).

## Reporting Bugs & Proposing Features

- **Bug reports**: Use the [Bug Report template](https://github.com/azmil666/tavlo/issues/new?template=bug_report.yml).
- **Feature requests**: Use the [Feature Request template](https://github.com/azmil666/tavlo/issues/new?template=feature_request.yml).
- **Security issues**: Do **not** open a public issue. Follow [SECURITY.md](SECURITY.md).
