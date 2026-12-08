# NNN — Tasks

Legend: `[ ]` todo · `[~]` in progress · `[x]` done · `[!]` blocked

Every task cites at least one `US-`/`BR-` reference (constitution Article 1) or is
marked `infra`. Every task states **done when** as something a machine or a person
can check without reading the code.

Task ID format: `T-NNN-NN`. Tasks are ordered; do not start a task whose
dependencies are unresolved.

---

## 0. Prerequisites

- [ ] `T-NNN-01` **infra** — spec approved and plan approved · done when: both
      files carry `Status: approved`.

## 1. Data layer

- [ ] `T-NNN-02` — migration: `<table>` · refs `BR-NNN-01` · done when:
      `migrate deploy` and `migrate rollback` both run clean on an empty database.
- [ ] `T-NNN-03` — seed: `<reference rows>` · refs `infra` · done when: seed runs
      twice with no duplicate rows.

## 2. Shared contracts (`packages/shared`)

- [ ] `T-NNN-04` — enums, permission strings, error codes, DTO types · refs `infra`
      · done when: `pnpm -w typecheck` passes and backend + frontend both compile
      against the new types.

## 3. Domain / service logic

- [ ] `T-NNN-05` — `<service method>` · refs `BR-NNN-02`, `BR-NNN-03` · done when:
      unit tests cover each cited rule with hand-computed figures.

## 4. API

- [ ] `T-NNN-06` — `<METHOD> /v1/<path>` guarded by `<permission>` · refs
      `US-NNN-01` · done when: integration test asserts 200 for permitted role and
      403 for every other role in the matrix.

## 5. UI

- [ ] `T-NNN-07` — `<surface>` · refs `US-NNN-01` · done when: Playwright/Vitest
      test covers the happy path plus the client-visible validation errors.

## 6. Tests

- [ ] `T-NNN-08` — permission matrix test for every new endpoint · done when: the
      matrix test enumerates endpoint × role cases and fails on any missing entry.
- [ ] `T-NNN-09` — idempotency/retry test for money-mutating endpoints · refs
      `BR-NNN-xx` · done when: replaying the same key twice produces one record.
- [ ] `T-NNN-10` — solo-operator smoke test: fresh install, one account only, set up
      the club, create a person, issue a document · refs `BR-NNN-xx` · done when: the
      script passes with a single account and no approval prompt (Article 16).

## 7. Documentation & seed data

- [ ] `T-NNN-11` — merge glossary additions into `docs/glossary.md` · done when:
      every term listed in the spec section 11 exists with a code identifier.
- [ ] `T-NNN-12` — update `docs/architecture.md` and add ADRs · done when: every
      decision in `plan.md` §1 has a file in `docs/decisions/`.

## 8. Manual verification script

Steps a human runs to accept the feature, with expected observed results.

1. <step> → expect <result>
2. <step> → expect <result>

---

## Definition of done

- [ ] All tasks complete, none `[!]`.
- [ ] `pnpm lint`, `pnpm typecheck`, `pnpm test` green.
- [ ] No financial or stock row was ever hard-deleted during testing.
- [ ] No rule in this feature needs a second account holder to complete (Article 16).
- [ ] Every acceptance criterion in the spec has an automated test **or** a
      numbered manual step above.
- [ ] Traceability intact: `US-*` → `BR-*` → `T-*` → test → `AC-*`.
- [ ] Feature leaves the system deployable (constitution Article 12).
