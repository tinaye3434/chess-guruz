# 001 — Tasks

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked

Every task cites at least one `US-`/`BR-` reference (constitution Article 1) or is
marked `infra`. Every task states **done when** as something a machine or a person
can check without reading the code.

Task ID format: `T-001-NN`. Tasks are ordered; do not start a task whose
dependencies are unresolved.

---

## 0. Prerequisites

- [x] `T-001-01` **infra** — spec approved and plan approved · done when: both files carry
      `Status: approved`. *(spec approved 2026-12-08, `plan.md` written 2026-12-08)*

## 1. Workspace & environment

- [x] `T-001-02` **infra** — pnpm workspace (`backend`, `frontend`, `packages/shared`),
      strict `tsconfig`, ESLint with the Article 2/13 bans (`new Date()`, `Date.now()`,
      `Decimal`), Prettier, `.nvmrc` (`26`) + `engines.node` (`>=26.0.0 <27.0.0`) +
      `packageManager` (`pnpm@10`) for **Node 26 LTS "Lithium"** (LTS 2026-10-28,
      maintained to 2029-04-30), `.env.example` with every key from `plan.md` §10 ·
      refs `infra` · done when: the major of the running `node -v` equals the `.nvmrc`
      major, an install under a mismatched major fails (`engine-strict=true` in
      `.npmrc`), `pnpm -w typecheck` passes on the empty workspace and `pnpm lint` fails
      on a file containing `new Date()` under `backend/src/**` but not inside
      `club-clock.ts`. Constraint discovered 2026-12-08: **`corepack` is no longer
      bundled with Node 26**, so `corepack enable` cannot be the install path — pnpm is
      installed with `npm i -g pnpm@10` and pinned by `packageManager`, and CI
      (`T-001-04`) must install it the same way. *(done 2026-12-08: `pnpm
      verify:scaffold` reports **8/8 claims** — node `v26.13.1` against `.nvmrc` `26`,
      `engines.node` admitting it, a mismatch refused with
      `ERR_PNPM_UNSUPPORTED_ENGINE` in a throwaway directory, `new Date()` under
      `backend/src/**` refused by `no-restricted-syntax` while the identical line in
      `club-clock.ts` passes, and `.env.example` carrying exactly the 11 keys from
      `plan.md` §10. `pnpm -w typecheck`, `pnpm lint` and `pnpm format:check` are green.
      The four done-when clauses are now executable, so CI can assert them instead of a
      reviewer.)*
- [x] `T-001-03a` **infra** — `compose.yaml`: `db` (Postgres 16, volume `pgdata`,
      loopback-bound host port **5433**, since a developer machine often already runs
      Postgres on 5432) and a `db-test` service behind the `test` profile (tmpfs, port
      5434), with `pnpm db:up` / `db:down` / `db:test:reset` · refs `infra` · done when:
      `docker compose up -d --wait db` reports healthy, the named volume survives
      `db:down` then `db:up`, and `pnpm db:test:reset` recreates the disposable database
      in under 10 seconds. *(split out of `T-001-03` on 2026-12-08: the original done-when
      required a reachable `/healthz` through Caddy, which cannot exist before the NestJS
      bootstrap in `T-001-31` and the web app in `T-001-32`. A task cannot be finished
      before the code it serves exists.)* *(done 2026-12-08: `db` healthy on
      `127.0.0.1:5433`, `select version()` → `PostgreSQL 16.16 on
      x86_64-pc-linux-musl`; a probe table created before `pnpm db:down` was still
      present after `pnpm db:up`, so `pgdata` survives a restart; `pnpm db:test:reset`
      prints `already up, chess_guruz_test recreated in 0.5 s, 0 tables in public`, total
      2.2 s against the 10 s budget. The first, cold invocation took 8.6 s, of which
      7.4 s was the image pull and `initdb`, so the budget measures the recreation and
      reports the container start separately rather than failing on a cold CI runner.)*
- [ ] `T-001-03b` **infra** — the other three services: `api`, `web` (both
      `FROM node:26-alpine`) and `proxy` (Caddy, routing `/api/*` to `api` and everything
      else to `web` on one origin) · refs `infra` · done when: `docker compose up -d`
      gives a reachable `/healthz` through the proxy and both images report a Node 26
      runtime. Blocked by `T-001-31` and `T-001-32`; it holds this position in the order
      but cannot start until they land.
- [ ] `T-001-04a` **infra** — GitHub Actions CI (`.github/workflows/ci.yml`) running the
      checks that exist today: `format:check`, `typecheck`, `lint`, `verify:scaffold`, and
      `db:test:reset` against the compose `test` profile on the runner's own Docker, with
      Node taken from `.nvmrc` and pnpm installed by `npm i -g pnpm@10` (Node 26 has no
      corepack) · refs `infra` · done when: a red build on any of those checks blocks
      merge. *(split from `T-001-04` on 2026-12-08: five of its six named checks — unit,
      integration, `migrate deploy`, `verify:rls`, `verify:restore` — cannot run before
      the scripts that implement them exist (`T-001-05` onward, `T-001-10`, `T-001-27`,
      `T-001-42`), and Vitest is not installed yet. A workflow step that calls a missing
      script is red on every push, and a permanently red pipeline is one people stop
      reading — which is worse than no pipeline, because it looks like coverage.)
      *(written 2026-12-08 and green on its own first push — run `48055093285`: `checks`
      20 s for `format:check`/`typecheck`/`lint`/`verify:scaffold`, `database` 29 s for
      `db:test:reset` on the runner's Docker, every step `success`. Still unticked,
      because the done-when is *blocks merge*, which lives in a repository setting rather
      than in a file: Settings → Rules → new branch ruleset for `main` → require the
      status checks `checks` and `database`. A ticked box claiming a gate nobody switched
      on is the failure mode this project keeps refusing.)*
- [ ] `T-001-04b` **infra** — the remaining stages of `T-001-04`, each added when its
      script exists: Vitest unit tests, Vitest + Supertest integration against the `test`
      profile database, `migrate deploy` on an empty database, `pnpm verify:rls`, and a
      nightly `verify:restore` job · refs `infra` · done when all six checks are required
      statuses on `main` and the nightly job has a green run on record. *(started
      2026-12-08: the integration and `migrate deploy` stages landed as soon as the scripts
      behind them existed — the `database` job now installs, recreates the disposable
      database, applies every migration and runs `pnpm test` against it. The unit-test stage
      waits for the first unit test rather than shipping a step that exits non-zero on an
      empty project; `verify:rls` waits on `T-001-10` and the nightly restore on `T-001-42`.
      Green on the first push that carried them — run #6, `c100c3e`, 36 s in total:
      `checks` 31 s, `database` 31 s with steps 6–8 (`Recreate the disposable database`,
      `Apply migrations`, `Tests`) all `success`.)*

## 2. Data layer

- [x] `T-001-05a` — the test harness `T-001-05` is written against: `vitest` + `pg` in
      `backend/`, a `vitest.config.ts` with `unit` and `integration` projects, a `test`
      script in each workspace that has tests plus `pnpm test` / `pnpm test:fresh` at the
      root, and `TEST_DATABASE_URL` in plan.md §10, `.env.example` and
      `REQUIRED_ENV_KEYS` · refs `infra` · done when: `pnpm test` runs against the
      disposable database, its first test asserts `current_database()` is
      `chess_guruz_test`, and a run pointed anywhere else fails before a single test. *(split
      from `T-001-05` on 2026-12-08: its done-when names a test, and there was no runner,
      no `TEST_DATABASE_URL` and no root `test` script — the same shape of gap as
      `T-001-03` and `T-001-04`. `TEST_DATABASE_URL` is a three-file change, not one:
      `verify-scaffold` compares plan.md §10 against `.env.example` in both directions, so
      adding the key to one and not the other turns CI red, and the whole addition has to
      be one commit.)* *(done 2026-12-08: `vitest 5.1.2` + `pg 8.23.1` as backend
      devDependencies; `pnpm test` → 4/4 on the `integration` project in 1.5 s;
      `verify:scaffold` → `8/8 claims hold`, `12 keys`. Both guards were run, not assumed:
      with `TEST_DATABASE_URL` pointed at `127.0.0.1:5433/chess_guruz` the run exits 1 with
      `points at database "chess_guruz"; integration tests run only against
      "chess_guruz_test"`, and with `.env` moved aside it exits non-zero with
      `TEST_DATABASE_URL is not set`. `unit` is a separate project so no unit test ever
      needs Docker.)*
- [x] `T-001-05` — migration `0001_organisation_person`: `organization`,
      `organization_setting`, `person`, `contact_point` · refs `BR-001-03`, `BR-001-05`,
      `BR-001-28` · done when: `migrate deploy` and a full reset both run clean, and a test
      asserts `information_schema.columns` for `person` contains no date-of-birth column and
      that `pg_enum` for `contact_point_type` holds exactly `email` and `phone`.
      Constraint discovered 2026-12-08: the `prisma` dist-tag **`latest` resolves to
      `8.0.0-rc.40`**, a release candidate, and `8.0.0-rc.41` within the same day (the
      last stable line, `7.10.1`, sits under `prev`) — a tag that moves that fast is
      exactly what an exact pin is for, so the dependency is pinned explicitly in
      `backend/package.json` and never added with `@latest`. Prisma 7 is ESM-only and
      needs `prisma.config.ts` plus a driver adapter (`@prisma/adapter-pg`), which is
      what turns `SET LOCAL app.org_id` into a per-transaction concern for `T-001-14`.
      *(`OQ-002-03` resolved 2026-12-08 by **ADR-008**: no postal address in MVP, so
      `ContactPointType` is `email | phone` and `contact_point` gains no address columns.
      The decision had to land here rather than in 002's plan, because this migration
      creates the enum — deferring it would have shipped a `postal` value that
      `BR-002-07`'s five fields cannot fit, and un-shipping an enum value after rows exist
      is a migration rather than a line.)* *(done 2026-12-08: `prisma`, `@prisma/client`
      and `@prisma/adapter-pg` all at `7.10.1`, exact; `backend/prisma.config.ts` takes the
      URL from `MIGRATE_DATABASE_URL` and loads `.env` with `process.loadEnvFile` rather
      than `dotenv`; `schema.prisma` holds the four models plus `contact_point_type`, and
      deliberately no `generator client` yet — nothing reads a client, and Prisma 7's
      generator writes TypeScript into the source tree, where it would be typechecked and
      linted as hand-written code. Migration directory keeps Prisma's timestamp prefix
      (plan.md §8). `pnpm db:test:reset` (0 tables) → `pnpm db:test:migrate` applied
      `20261208125819_0001_organisation_person` in 2.8 s, and a second run reported
      `No pending migrations to apply`; the development database reports
      `Database schema is up to date!`; `pnpm test` 9/9 over two integration files. Both new
      assertions were made to fail on purpose rather than assumed: `ALTER TYPE
      contact_point_type ADD VALUE 'postal'` in the test database produced
      `expected [ 'email', 'phone', 'postal' ] to deeply equal [ 'email', 'phone' ]`, and
      dropping the schema produced the named fix
      ``run `pnpm db:test:reset && pnpm db:test:migrate` `` instead of passing over an empty
      set. `prisma migrate reset` was refused by the CLI's own consent gate and not forced —
      the full-reset evidence comes from the disposable database instead. The same migration
      then applied from zero on the CI runner: run #6 (`c100c3e`), `Apply migrations` and
      `Tests` both `success`.)*
- [x] `T-001-06` — migration `0002_identity`: `user_account`, `session`, `invitation`,
      `password_reset_token`, `sign_in_attempt` · refs `BR-001-06`, `BR-001-07`,
      `BR-001-09`, `BR-001-11` · done when: migrate up/down clean on an empty database and
      every table carries a non-null `org_id` (except `sign_in_attempt`, which may be null
      before the organisation is known).
      *(done 2026-12-08: `20261208142613_0002_identity` creates the five tables and the
      `account_status` enum (`invited | active | deactivated`, no `deleted` value to fall
      back on). Two lines in plan.md §2.1's sketch were made explicit rather than copied:
      `user_account.person_id` gets a real foreign key to `person` with `ON DELETE RESTRICT`,
      because §2.4 fixes that on-delete behaviour and a column sketch cannot express it — so
      `person` gains the `userAccounts` back-relation. `deactivated_by` stays an
      unconstrained UUID, matching `person.created_by`, since break-glass recovery has no
      account row to point at. `userRoles` is absent until `T-001-07`: a relation field cannot
      exist before `user_role` does. Evidence from an empty database —
      `pnpm db:test:reset` (`0 tables in public`) then `pnpm db:test:migrate` applied
      `0001` and `0002` in 6.6 s, and the runner reported `No pending migrations to apply`
      on the second run. Prisma has no down migrations, so "down" is the reset itself, which
      drops and recreates the database: not executable evidence of a `DROP`, and not claimed
      as any. `pnpm test` 16/16 over the two integration files, `schema.e2e-spec.ts` now
      seven tests for 0002. Both new invariants were made to fail on purpose rather than
      assumed: `alter table session alter column org_id drop not null` failed the nullable
      exception test with two nullable tables where one is allowed, and
      `alter table user_account drop constraint user_account_person_id_fkey` failed the
      on-delete test. 0001's tenant-scoping assertion was narrowed to its own three tables —
      it had asserted that *no* `org_id` in the schema is nullable, which this migration
      deliberately breaks once. One miss: `pnpm format:check` is a CI step but is not part of
      `pnpm lint`, so CI run #9 failed on a long assertion line that Prettier wanted wrapped.
      Four gates from now on — `format:check`, `lint`, `typecheck`, `test`.)*
- [ ] `T-001-07` — migration `0003_rbac` with seed: 7 roles, 17 permissions, matrix v0.3
      rows · refs `BR-001-12`, `US-001-05` · done when: the seed runs twice and
      `select count(*) from permission` is unchanged the second time.
- [ ] `T-001-08` — migration `0004_audit_idempotency`: `audit_log`, `idempotency_record` ·
      refs `BR-001-13`, `BR-001-19` · done when: both tables exist with their unique and
      expiry indexes, verified by `\d+` output captured in the PR.
- [ ] `T-001-09` — migration `0005_documents`: `document_sequence`, `document_template`,
      `rendered_document`; seed `ORG` template v1 active and `RCP`/`INV`/`CRN`/`SUB`/`EXP`
      v1 inactive · refs `BR-001-17`, `BR-001-25` · done when: exactly one active template
      exists after seeding and re-running the seed does not duplicate it.
- [ ] `T-001-10` — migration `0006_runtime_role_and_rls`: runtime DB role, grants,
      `ENABLE`+`FORCE ROW LEVEL SECURITY` with one policy per tenant table,
      `REVOKE UPDATE, DELETE` on `audit_log` and `rendered_document` · refs `BR-001-03`,
      `BR-001-04`, `BR-001-14` · done when: `pnpm verify:rls` reports every tenant table
      covered, and a `DELETE FROM audit_log` executed as the runtime role fails with a
      privilege error (`AC-001-07`).
- [ ] `T-001-11` — migration `0007_partial_indexes`: `lower(email)` unique, one active
      account per person, one primary contact per type · refs `BR-001-06`, `BR-001-07` ·
      done when: inserting `Treasurer@Club.org` after `treasurer@club.org` fails, and a
      second active account for one person fails while a replacement after deactivation
      succeeds (`AC-001-22`, `AC-001-23`).

## 3. Shared contracts (`packages/shared`)

- [ ] `T-001-12` — `Money` value object (`of`, `add`, `subtract`, `multiply`,
      `assertSameCurrency`), `formatMinor`, single rounding module, `PERMISSIONS` (17
      entries, including `platform.person.read/create/update`), `ERROR_CODES` (24 entries
      from `plan.md` §6), zod DTO schemas with `.strict()`, and the `LedgerPosting` type ·
      refs `BR-001-16`, `BR-001-12`, `infra` · done when: `pnpm -w typecheck` passes for
      backend and frontend against the same types, a misspelled permission string is a
      compile error, `money.spec.ts` contains the worked example from `plan.md` §9 verbatim,
      and `2 147 483 647` is accepted while `2 147 483 648` is rejected with
      `MONEY_OVERFLOW` and writes nothing (`AC-001-12`).

## 4. Domain / service logic

- [ ] `T-001-13` — `ClubClock` (`now`, `clubDate`, `clubYear`, `startOfClubDay`,
      `boundaryFor`) driven by the organisation's IANA timezone · refs `BR-001-02` ·
      done when: table-driven tests pass at 23:40 local on 31 December, on 29 February, and
      for a server clock in UTC while the club is in `Africa/Harare` (`AC-001-01`).
- [ ] `T-001-14` — request context (`AsyncLocalStorage`) + Prisma client extension that
      injects `org_id` on create and filters on read, and opens the per-request transaction
      that sets `app.org_id` · refs `BR-001-03`, `BR-001-04` · done when: an integration
      test with two organisations returns zero rows from organisation A's endpoint for
      organisation B's records, including by direct id lookup (`AC-001-06`), and touching a
      tenant model with no context throws `ORG_CONTEXT_MISSING`.
- [ ] `T-001-15` — audit extension over an `AUDITED_MODELS` registry, before/after capture,
      `requestId`, plus the pino redaction hook and `@Personal()` tagging · refs
      `BR-001-13`, `BR-001-14`, `BR-001-15` · done when: `audit-coverage.spec.ts` fails when
      a model is removed from the registry, an edited record's audit row shows actor,
      timestamp and both the old and new value (`AC-001-08`), and a failing request carrying
      an email and a phone number emits no such value at any log level (`AC-001-15`).
- [ ] `T-001-16` — `PasswordService`: Argon2id (`m=19456, t=2, p=1`), ≥ 12 code points,
      rehash-on-sign-in when parameters change · refs `BR-001-08` · done when: a hash verifies
      round-trip, an 11-character password is refused with `AUTH_PASSWORD_TOO_WEAK`, and no
      test anywhere asserts on a plaintext password being present in a response or log.
- [ ] `T-001-17` — authentication: sign-in, session issue (hashed token, idle 8 h, absolute
      30 d), `last_used_at` refresh, sign-out, sign-out-everywhere, deactivated-account
      refusal · refs `US-001-04`, `BR-001-11` · done when: a wrong password and an unknown
      email produce byte-identical responses (`AC-001-02`), and a revoked session is refused
      on the very next request.
- [ ] `T-001-18` — `SignInThrottle` over `sign_in_attempt`: 5 failures per email in 15
      minutes → 15-minute lockout, 20 per IP · refs `BR-001-10` · done when: after five
      failures, the sixth attempt with the **correct** password is refused with
      `AUTH_ACCOUNT_LOCKED` and a positive `retryAfterSeconds` (`AC-001-03`).
- [ ] `T-001-19` — invitations (issue, supersede, consume, 72-hour expiry) and password
      reset (issue, consume, revoke all sessions) · refs `US-001-02`, `US-001-03`,
      `BR-001-09` · done when: an invitation used at exactly 72 hours is refused
      (`AC-001-04`), a superseded token is refused, and a consumed token cannot be reused.
- [ ] `T-001-20` — `PermissionResolver` + `@RequirePermission` global guard: union of roles,
      recomputed per request from `user_role`/`role_permission`, no cache · refs
      `US-001-06`, `BR-001-12` · done when: with `treasurer` + `arbiter` a permitted call
      succeeds, and after removing `arbiter` the same call fails without re-authenticating
      (`AC-001-05`).
- [ ] `T-001-21` — `OrganisationService`: create at first run, update, `finalise` (one-way
      freeze of currency and financial-year start), logo upload, recovery-code rotation ·
      refs `US-001-01`, `BR-001-01` · done when: changing the currency after finalise is
      refused with `ORG_FIELD_FROZEN` and the stored value is unchanged.
- [ ] `T-001-22` — `PersonService`: create with contacts and no account, update, search;
      strict DTO that rejects an unexpected `dateOfBirth` key · refs `US-001-07`,
      `BR-001-05`, `BR-001-06`, `BR-001-28` · done when: a person without email or date of
      birth is created with a guardian phone only (`AC-001-13`), no login can be issued for
      them, and a second active account for the same person is refused while one after
      deactivation succeeds (`AC-001-23`).
- [ ] `T-001-23` — `AccountService` + `RoleService`: invite, activate, deactivate,
      reactivate, assign/revoke roles, **last-administrator protection** counted inside the
      transaction · refs `BR-001-11`, `BR-001-23`, `US-001-13` · done when: deactivating the
      only active admin and removing its `admin` role both fail with
      `LAST_ADMIN_PROTECTED` and the account still signs in (`AC-001-18`), a deactivated
      account still resolves to a named person when an audit row citing it is viewed
      (`AC-001-14`), and a two-admin concurrent deactivation test lets exactly one succeed.
- [ ] `T-001-24` — `DocumentNumberService.allocate(tx, type)` using the
      `INSERT … ON CONFLICT DO UPDATE … RETURNING` from `plan.md` §5.2, formatted
      `<TYPE>-<YYYY>-<NNNNNN>` with the year from `ClubClock` · refs `BR-001-17`,
      `BR-001-18` · done when: 50 concurrent allocations yield 50 distinct consecutive
      numbers, a rolled-back transaction consumes none, and the last 2026 number is followed
      by `-000001` in 2027 (`AC-001-11`).
- [ ] `T-001-25` — `DocumentRenderService` + provider registry + `orgProfileProvider` +
      PDF layout via `pdfkit` + reprint as `COPY` · refs `US-001-14`, `BR-001-25`,
      `BR-001-26`, `BR-001-27` · done when: rendering the same number twice leaves
      `copy_seq = 0` unchanged, stores a `COPY` artefact, both are retrievable by number
      (`AC-001-20`), and the sequence value is identical before and after a render
      (`AC-001-21`).
- [ ] `T-001-26` — `IdempotencyInterceptor` (fingerprint, replay, conflict, 7-day sweep)
      applied to the decorated routes · refs `BR-001-19`, `BR-001-20`, `BR-001-21`,
      `US-001-09` · done when: a missing header returns 422, a replay returns the original
      body with one record created (`AC-001-09`), a changed body under the same key returns
      `IDEMPOTENCY_KEY_CONFLICT` (`AC-001-10`), and the sweep never removes a row early.
- [ ] `T-001-27` — `pnpm admin:recover` CLI + `pnpm sweep` + `pnpm verify:rls` +
      `pnpm verify:restore` · refs `BR-001-24`, `US-001-12` · done when: recovery restores
      access for a locked-out sole admin, writes exactly one `recovery` audit row, leaves
      every earlier row present and unmodified (`AC-001-19`), and refuses a reused code.

## 5. API

Wire every route from `plan.md` §4 with its named permission, the error envelope and the
pagination contract.

- [ ] `T-001-28` — `/v1/setup`, `/v1/auth/*` (8 routes), `/v1/me` · refs `US-001-01`,
      `US-001-03`, `US-001-04`, `BR-001-09` · done when: `/v1/setup` on a fresh database
      creates organisation + person + admin account, returns the recovery code exactly once,
      and a second call returns `ORG_ALREADY_SET_UP`.
- [ ] `T-001-29` — `/v1/organisation*` (4 routes incl. `finalise` and logo) and `/v1/roles`
      · refs `US-001-01`, `BR-001-01` · done when: each route asserts its
      `platform.organisation.*` permission and the matrix test lists all four.
- [ ] `T-001-30` — `/v1/people*` (4 routes), `/v1/users*` (5 routes), `/v1/audit` · refs
      `US-001-07`, `US-001-08`, `BR-001-23` · done when: `GET /v1/people/:id` for another
      organisation's id returns `NOT_FOUND`, and deactivating the last admin returns
      `LAST_ADMIN_PROTECTED`.
- [ ] `T-001-31` — `/v1/documents*` (4 routes), `/healthz`, `/v1/health` · refs `US-001-10`,
      `US-001-14` · done when: `POST /v1/documents/organisation-profile` without
      `Idempotency-Key` returns `IDEMPOTENCY_KEY_REQUIRED`, and `GET …/content` returns
      `application/pdf` whose body matches the stored `sha256`.

## 6. UI

- [ ] `T-001-32` — sign-in, forgot/reset password, accept invitation · refs `US-001-03`,
      `US-001-04` · done when: Playwright covers the lockout message and the
      expired-invitation message, and the session cookie is `httpOnly` + `Secure` +
      `SameSite=Lax`.
- [ ] `T-001-33` — first-run setup wizard, organisation settings (frozen fields read-only
      with the reason shown) · refs `US-001-01`, `BR-001-01` · done when: Playwright completes
      setup on a fresh database and shows the recovery code with a "store this now" warning.
- [ ] `T-001-34` — users & roles, people, my profile · refs `US-001-05`, `US-001-07` ·
      done when: a person is created with a phone only and no date-of-birth field appears
      anywhere in the form.
- [ ] `T-001-35` — audit trail viewer, document render & reprint, system health · refs
      `US-001-08`, `US-001-14` · done when: the viewer shows a before/after diff for an edited
      record and the reprint is visibly marked `COPY`.
- [ ] `T-001-36` — **mobile pass**: every screen above usable at 375 px wide, one thumb, no
      horizontal scroll · refs `US-001-13` · done when: the nine surfaces in spec §6 are
      ticked off in the PR description.

## 7. Tests

- [ ] `T-001-37` — permission matrix test: every route × 7 roles, allow/deny enumerated,
      fails when a route lacks a permission decorator — the test that makes `US-001-11` true
      for every feature after this one · refs `US-001-06`, `US-001-11`, `BR-001-12` ·
      done when: adding an unguarded route turns the suite red.
- [ ] `T-001-38` — tenancy + RLS suite: two organisations, every endpoint, plus
      `DELETE`/`UPDATE` attempts on append-only tables as the runtime role · refs
      `BR-001-03`, `BR-001-04`, `BR-001-14` · done when: every route is exercised and both
      append-only attempts fail.
- [ ] `T-001-39` — idempotency and retry suite for the decorated routes · refs `BR-001-19`,
      `BR-001-20` · done when: replay after a dropped response creates one record, and a
      conflicting replay creates none.
- [ ] `T-001-40` — **solo-operator smoke test** `pnpm smoke:solo`: fresh install, one account
      only — set up the club, create a person, render a numbered document, read the audit
      trail · refs `BR-001-22`, `US-001-13` · done when: the script passes with a single
      account and asserts that no approval prompt or second login ever appeared
      (`AC-001-17`, Article 16).
- [ ] `T-001-41` — Playwright E2E seam suite: setup → invite → sign-in → create person →
      render + reprint · refs `US-001-01`–`US-001-04`, `US-001-14` · done when: the suite is
      green against a fresh database in CI.
- [ ] `T-001-42` — restore drill wired into CI nightly · refs `US-001-12` · done when:
      `pnpm verify:restore` passes on an empty host and the health endpoint reports the
      expected migration count (`AC-001-16`).

## 8. Documentation & seed data

- [ ] `T-001-43` — verify every spec §11 term exists in `docs/glossary.md` with the code
      identifier used by the Prisma models · refs `infra` · done when: a script compares the
      spec table to the glossary and exits non-zero on a missing term.
- [ ] `T-001-44` — write `docs/architecture.md` (module boundaries, the ledger boundary from
      ADR-002, the request lifecycle, the RLS backstop) and `docs/runbook.md` (deploy, backup,
      restore, rotate secrets, **break-glass recovery**, TLS renewal) · refs `US-001-12`,
      `BR-001-24` · done when: a person who has never seen the system restores a backup using
      only the runbook, evidenced by one timed rehearsal recorded in the PR.
- [x] `T-001-45` — update `docs/decisions/README.md` so ADR-001–008 each resolve to a file
      and every `plan.md` §1 decision names one · refs `infra` · done when: every ADR
      referenced in `plan.md` §1 resolves to an existing file.
      *(done 2026-12-08, no file changed: the condition was already met. §1 cites ADR-001
      (decision 1), ADR-002 (2), ADR-003 (3), ADR-006 (5) and ADR-004 (13), and
      `docs/decisions/` holds `ADR-001`–`ADR-008`; the index lists all eight with status and
      amendments. Decisions 4, 6–12 and 14–16 deliberately name no ADR — they are this plan's
      own tradeoffs, not decisions expensive to reverse elsewhere. ADR-005, 007 and 008 are
      cited from the spec and §2.1 rather than §1, which the task does not require.)*

## 9. Manual verification script

Steps the operator runs on a fresh installation, in order, on a phone where possible.

1. Open the site on a phone → expect the first-run setup screen, not a sign-in form.
2. Complete setup with club name, currency, timezone and financial-year start → expect a
   recovery code shown once, with a warning that it cannot be shown again.
3. Sign in as the only account → expect admin screens and no "awaiting approval" state.
4. Create a junior person with a guardian phone and no email → expect success, and no date of
   birth field on the form.
5. Invite a second user by email; open the link in a private window → expect the password
   form, then a successful sign-in.
6. Render the club profile document → expect a PDF numbered `ORG-<year>-000001`.
7. Render it again → expect a second file marked `COPY`, with the original still retrievable.
8. Try to deactivate your own admin account → expect a refusal naming the last-administrator
   rule, and you can still sign in.
9. Filter the audit trail to your own account → expect setup, person creation, the invitation
   and both renders, each with a timestamp.
10. Submit the render request twice on a throttled connection without waiting for the first
    response → expect one document number, not two.

---

## Definition of done

- [ ] All tasks complete, none `[!]`.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` green.
- [ ] No financial or stock row was hard-deleted during testing (none exist yet; the
      append-only guard on `audit_log`/`rendered_document` proves the mechanism).
- [ ] No rule in this feature needs a second account holder to complete (Article 16), shown
      by `pnpm smoke:solo`.
- [ ] Every acceptance criterion in the spec has an automated test **or** a numbered manual
      step above: `AC-001-01`–`AC-001-23` all appear in §7 or §9.
- [ ] Traceability intact: `US-*` → `BR-*` → `T-*` → test → `AC-*`.
- [ ] Feature leaves the system deployable (Article 12): `migrate deploy`, `pnpm verify:rls`
      and `pnpm verify:restore` all pass on the deployment host.
- [ ] Spec `Status` moves to `implemented` only when every box above is ticked.

