# Coding conventions

| Field | Value |
|---|---|
| Status | active |
| Applies to | `backend/`, `frontend/`, `packages/shared/`, `scripts/` |
| Enforced by | ESLint, TypeScript, `pnpm verify:scaffold`, tests — see §12 |
| Last reviewed | 2026-12-08 |

Where a rule can be enforced by a tool it says which tool; where it cannot, it says
so plainly instead of pretending review will catch it. Rules that restate the
constitution cite the article rather than repeating its argument.

---

## 1. Language and layout

**ESM everywhere.** Every `package.json` sets `"type": "module"`; TypeScript compiles
with `module`/`moduleResolution` `nodenext` and `verbatimModuleSyntax`. NestJS 12 and
Prisma 7 are themselves ESM packages, so a CommonJS backend would be the odd one out.
Relative imports carry their `.js` extension (`import { x } from './x.js'`) because
`nodenext` resolves the emitted path, not the source path.

```
backend/          src/main.ts            bootstrap; config validation; shutdown hooks
                  src/app.module.ts      the only place modules are wired together
                  src/config/            validated env, Prisma client, ClubClock
                  src/common/            guards, interceptors, filters, the envelope
                  src/modules/<feature>/ <feature>.module.ts | .controller.ts
                                         .service.ts | .dto.ts
frontend/         Next.js app (T-001-32 onwards)
packages/shared/  contracts both sides compile against
scripts/          verification scripts, run from the repository root
```

`packages/shared` is consumed as TypeScript source — no build step sits between
editing a contract and seeing the error in the backend or the web app.

**Layering.** A controller validates and delegates; a service holds the rule; Prisma
sits behind the service. A controller that calls `prisma` directly is a review
rejection, because it puts a rule where no test can reach it without HTTP. The ledger
boundary from ADR-002 is the sharpest case: only `LedgerService` writes
`journal_entry`/`journal_line`, and other modules call it inside their own
transaction.

## 2. Naming

| Thing | Convention | Example |
|---|---|---|
| File | kebab-case, dotted role suffix | `person.controller.ts`, `club-clock.ts` |
| Class | PascalCase, role suffix | `PersonService`, `PrismaExceptionFilter` |
| DTO | `<Verb><Noun>Dto` | `CreatePersonDto`, `UpdatePersonDto` |
| Test | `<subject>.spec.ts` beside the subject | `money.spec.ts` |
| Prisma model | PascalCase singular | `ContactPoint` |
| Column | snake_case via `@map`, plural tables | `org_id`, `contact_point` |
| Permission | `<module>.<entity>.<action>` | `platform.person.create` |
| Error code | `SCREAMING_SNAKE`, module-first | `ORG_FIELD_FROZEN`, `ORG_CONTEXT_MISSING` |

Names are English and spelled out: `organisation` follows the codebase's British
spelling in prose, `ORG`/`org_id` in identifiers.

## 3. Validation and DTOs

Every input crosses a zod schema at the boundary, through `nestjs-zod`; a handler
never reads `req.body` fields it has not validated. Schemas are `.strict()`, so an
unexpected key is a 400 rather than a silently ignored field — this is what makes
`T-001-22`'s "rejects an unexpected `dateOfBirth` key" checkable.

Validation messages are written for the person filling the form ("Enter a phone
number the club can reach you on"), not for the developer.

## 4. Errors and responses

One envelope for every failure, from `packages/shared`:

```ts
{ code: string, message: string, details: Array<{ field: string, message: string }> }
```

`code` is the machine value; `message` may be reworded later; `details[].field` is a
dot path so the frontend can mark the offending input. Success responses return the
resource or a list envelope with `items` and `page` — never a bare array at the top
level, and never `{ status: 'Success', data: { ... } }`.

Prisma's error codes are translated in **one** filter — `P2002` to a duplicate-field
409, `P2025` to a 404, `P2003` to a 400 "that reference does not exist" — and every
translated error carries our own stable code. Mapped per handler, the same violation
would arrive with two different meanings.

Cross-organisation reads return **404**, never 403 (ADR-003): a 403 confirms the
record exists.

## 5. Time

`ClubClock` is the only module that reads the wall clock. Everything else injects it
and calls `now()` / `clubDate()` / `clubYear()`. ESLint refuses `new Date()`,
`Date.now()` and `Date.parse()` outside `club-clock.ts` — Article 13, plan.md §1
decision 14 — and `pnpm verify:scaffold` proves the refusal.

Durations and expiry windows are configuration (`SESSION_IDLE_MINUTES`,
`INVITATION_TTL_HOURS`), never inline arithmetic: `1000 * 60 * 60 * 24 * 7` is a
number nobody re-reads.

## 6. Money

Money is an integer count of minor units, wrapped by `Money` from
`packages/shared`; the database column is `BIGINT` and the JSON value is a number.
ESLint refuses `new Decimal(...)` and imports of `decimal.js`, `bignumber.js` and
`big.js` in the backend (Article 2). Stack traces and logs never print an amount
without its currency.

## 7. Security defaults

| Concern | Default | Why it is not configurable per call site |
|---|---|---|
| Password storage | Argon2id, `m=19456, t=2, p=1`, rehash on sign-in when parameters change | `BR-001-08` names the algorithm; parameters live in one module |
| Session | Opaque token, hashed in `session`, `httpOnly`, `Secure`, `SameSite=Lax` | A JWT cannot be revoked on the next request (`BR-001-12`) |
| Authorisation | A guard on the controller, naming the permission `plan.md` §9 grants | Article 6: an unguarded endpoint is a defect, not a shortcut |
| Secrets | Read once from validated config at boot; a missing key fails startup | A default value is how a development secret reaches production |
| Personal data | Tagged `@Personal()` and redacted in logs (Article 8) | Redaction is a default, not a decision at each log line |

## 8. Logging

Structured logs through `nestjs-pino`, one line per request carrying `requestId`,
route, status and duration. Never log a password, token, session id, email address or
phone number — not at debug level either, because debug is what a volunteer turns on
while helping. Log identifiers, not values. An error is logged once, where it is
handled, not once per layer it passes through.

## 9. Tests

| Kind | Location | Rule |
|---|---|---|
| Unit | beside the subject, `<subject>.spec.ts` | Pure logic; no database; clock injected and fixed |
| Integration | `backend/test/` | Real Postgres; one organisation unless the test is about tenancy |
| E2E | Playwright, `frontend/e2e/` | The operator's path, not the developer's |

A test asserts the rule's own numbers: worked examples from `plan.md` §9 appear
verbatim, and no test asserts that a plaintext password appears in a response or a
log. Time-dependent tests pass a fixed clock; only `club-clock.spec.ts` uses real
time.

`pnpm test` runs every workspace's tests; `pnpm test:fresh` recreates the disposable
database, applies the committed migrations and then runs the tests — that is what CI will
run. Integration tests read `TEST_DATABASE_URL` and nothing else — the harness refuses any
URL whose database is not `chess_guruz_test`, because the development database differs from
it by one port and one name, and a suite that empties tables must not be one copy-paste away
from the records the club actually uses.

## 10. Comments

A comment says why, not what. The code already says what. Prefer a sentence about the
constraint being honoured ("RLS is the backstop; the filter is the convenience") over
a restatement of the next line. Signed-and-dated prose belongs in `docs/`, not in
source files.

## 11. Where this differs from the reference implementation

The layering and the boundary-validation habit were borrowed from the course backend
surveyed on 2026-12-08 (Express 5 + Prisma + zod). These specific choices were
rejected, and the table records why so the question is not reopened by accident:

| Reference pattern | Why it is refused here |
|---|---|
| Express instead of NestJS | Article 9 fixes the stack; changing it needs an amendment and an ADR |
| JWT in a cookie, `jsonwebtoken` | A session must be revocable on the next request (`BR-001-12`) |
| `bcryptjs` at cost 10 | `BR-001-08` names Argon2id |
| `new Date(0)`, `maxAge: 1000*60*60*24*7` | Article 13, and inline TTL arithmetic (§5) |
| Check-then-create (`findUnique` then `create`) | A race; rely on the unique constraint and translate `P2002` |
| Prisma queries inside controllers | Rules belong in services where tests reach them (§1) |
| `onDelete: Cascade` on owned rows | Articles 4 and 5: history is archived, never cascaded away |
| `updatedAt @default(now())` | Silently never updates; Prisma's `@updatedAt` is the correct attribute |
| `process.exit(1)` inside a config module | Kills the process from a library; throw and let bootstrapping fail |
| `import 'dotenv/config'` plus `process.env.X \|\| '5001'` | Silent defaults; configuration is validated once at startup (§7) |
| `{ status: 'Success', data: { … } }` | Inconsistent casing and nesting; one envelope (§4) |

## 12. What enforces what

| Rule | Enforced by |
|---|---|
| Strict TypeScript, strict `tsconfig` | `pnpm -w typecheck` |
| No clock reads outside `ClubClock` | ESLint `no-restricted-syntax` + `pnpm verify:scaffold` |
| No decimal money | ESLint `no-restricted-syntax`, `no-restricted-imports` |
| Node major pin | `.npmrc` `engine-strict=true` + `verify:scaffold` |
| Config keys complete | `pnpm verify:scaffold` against plan.md §10 |
| Formatting | `pnpm format:check` |
| One envelope, stable codes | Shared types now; the envelope test in `T-001-12` |
| Permission coverage per route | Permission-matrix test (`T-001-37`) |
| Audit coverage per model | `audit-coverage.spec.ts` (`T-001-15`) |
