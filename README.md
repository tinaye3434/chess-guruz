# Chess Guruz

A chess club management platform: memberships, merchandise, events, and the club's income
and expenditure — one web application for a club that needs auditable money and no
per-seat licence.

**Status: foundation only.** The workspace, the tooling, the database and CI exist; no
application screens do. The build order is
[`specs/001-platform-foundation/tasks.md`](specs/001-platform-foundation/tasks.md), and
the specification, plan and decisions that justify each task sit beside it.

## Prerequisites

| Tool   | Version                    | Why                                                                        |
| ------ | -------------------------- | -------------------------------------------------------------------------- |
| Node   | 26 (see `.nvmrc`)          | `engines.node` refuses anything else — `.npmrc` sets `engine-strict=true`  |
| pnpm   | 10, `npm i -g pnpm@10`     | Node 26 ships no corepack; the exact version is pinned by `packageManager` |
| Docker | with the compose v2 plugin | PostgreSQL 16 for development and for the disposable test database         |

## Quick start

```bash
git clone https://github.com/tinaye3434/chess-guruz.git
cd chess-guruz
npm i -g pnpm@10
pnpm install
cp .env.example .env      # fake values are enough for local work; .env is git-ignored
pnpm db:up                # PostgreSQL 16 on 127.0.0.1:5433
pnpm db:migrate           # applies the committed migrations
pnpm verify:scaffold      # proves the tooling itself, 8 claims
pnpm test:fresh           # disposable database on 5434, migrated, then Vitest
```

`pnpm dev` does not exist yet. `api` and `web` arrive in `T-001-03b`, and a script that
starts nothing is a lie about readiness.

## Checks

```bash
pnpm format:check     # Prettier
pnpm typecheck        # tsc across every workspace, no emit
pnpm lint             # ESLint, including the bans in docs/conventions.md
pnpm verify:scaffold  # lint bans fire, engine gate refuses, .env.example complete
pnpm db:test:reset    # recreates the disposable database, budgeted at 10 s
pnpm db:test:migrate  # applies the committed migrations to it
pnpm test             # Vitest: unit tests, then integration against the disposable database
```

`pnpm test:fresh` recreates the disposable database and then runs the tests, which is the
order CI uses. Integration tests read `TEST_DATABASE_URL` and refuse any database not
named `chess_guruz_test`, so a test run cannot be pointed at the development data by a
copy-paste.

`.github/workflows/ci.yml` runs two jobs on every push. `checks` runs formatting,
typecheck, lint and the scaffold proof; `database` recreates the disposable database,
applies every committed migration to it and then runs the tests — so "the migration
applies from an empty database" is a status check rather than a claim in a code review.
Turning both into merge blockers is a ruleset on the host, tracked in `T-001-04a`.
`verify:rls` (`T-001-10`) and the nightly restore (`T-001-42`) join them once their
scripts exist.

## Layout

```
backend/     NestJS API (T-001-31 onwards)     frontend/  Next.js app (T-001-32 onwards)
packages/    contracts both sides compile against
scripts/     verification scripts, run from the repository root
specs/       the specification, plan and task list each change is measured against
docs/        conventions, architecture decisions, runbook
compose.yaml PostgreSQL 16: `db` for development, `db-test` behind the `test` profile
```

## Where the thinking is

| Path                                                               | Holds                                                    |
| ------------------------------------------------------------------ | -------------------------------------------------------- |
| [`docs/constitution.md`](docs/constitution.md)                     | the articles every change is reviewed against            |
| [`docs/conventions.md`](docs/conventions.md)                       | how code is written here, and what was refused and why   |
| [`docs/decisions/`](docs/decisions/)                               | the ADRs: tenancy and RLS, the ledger, hosting, recovery |
| [`specs/001-platform-foundation/`](specs/001-platform-foundation/) | spec → plan → tasks for the foundation                   |

Hand-wrapped prose in `specs/` and `docs/` is excluded from Prettier on purpose: reflowing
it produces diffs nobody asked for.
