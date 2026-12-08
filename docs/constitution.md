# Chess Guruz — Project Constitution

| Field | Value |
|---|---|
| Project | chess-guruz — club management system (membership, retail, events, finance) |
| Version | 1.1 |
| Ratified | 2026-12-08 |
| Owner | Club operator (product) · maintainers (engineering) |
| Applies to | Every file in this repository, every spec, every plan, every pull request |

This constitution supersedes personal preference, habit and convenience. Where a
spec, plan or task conflicts with an article below, **the article wins** and the
spec must be amended before implementation continues.

An amendment requires: a written proposal in `docs/decisions/`, a version bump in
this header, and an entry in the Amendment log.

The club is currently run by **one person**, with volunteers helping out on club
nights and league matches (Article 16). The money is real. Articles 2–8 exist because
undoing a financial mistake in a live system is far more expensive than designing
it out up front.

---

## Article 1 — Spec before code

**Statement.** No implementation begins without an approved `spec.md`. No
`plan.md` is written for an unapproved spec. Every change traces to a requirement
ID (`US-*`, `BR-*`) or is explicitly marked `infra` in `tasks.md`.

**Why.** The club's processes are still being formalised. The written reasoning is
the only thing a committee handover or a new maintainer can trust.

**Enforcement.** `tasks.md` requires a reference on every task; a feature folder
without `spec.md` at `Status: approved` cannot produce a plan.

---

## Article 2 — Money is integers

**Statement.** Money is stored as an integer count of minor units plus an ISO-4217
currency code: `amount_minor INT`, `currency CHAR(3)`. No `Float`, no `Decimal`,
no bare `number` for money anywhere — not in the database, not in the API, not in
the UI state. Arithmetic goes through the shared `Money` value object. Rounding
policy lives in exactly one module.

**Why.** Floating point loses cents; `Decimal` invites "almost equal" comparisons
and drifts between languages. Integers cannot silently lose a cent.

**Enforcement.** The shared `Money` type is the only accepted money parameter type;
code review rejects raw numeric arithmetic on money; a lint boundary bans `Decimal`
in domain services. The known integer ceiling is documented in `ADR-001` and
rejected explicitly at the API boundary rather than truncated.

---

## Article 3 — One ledger

**Statement.** Every movement of money — dues, entry fees, counter sales,
expenditure, donations, prize payouts — posts through a single `LedgerService`.
No module keeps a private money total that can disagree with the ledger. Domain
modules emit their own record *and* the ledger posting inside one transaction.

**Why.** Two sources of truth for cash is how clubs end up with a treasurer's
spreadsheet that disagrees with the system and nobody trusts either.

**Enforcement.** Only `LedgerService` writes `journal_entry` / `journal_line`;
other modules' Prisma access is reviewed against a module boundary list. A
reconciliation report must always net to zero and is part of every launch check.

---

## Article 4 — Financial and stock history is append-only

**Statement.** Rows in `journal_entry`, `journal_line`, `payment`, `receipt`,
`stock_movement` and `audit_log` are never deleted or mutated in place. Corrections
are new reversal records carrying `voided_at`, `voided_by` and `void_reason`.
Money documents are numbered gaplessly within `(org, document type, year)`.

**Why.** A treasurer must be able to answer "why is this figure different from
last month" a year later. Gapless numbering is what makes a receipt book
defensible.

**Enforcement.** The application database role has `DELETE`/`UPDATE` revoked on
those tables by migration; Prisma exposes only create operations for them.

## Article 5 — Everything is audited

**Statement.** Every domain write records actor, timestamp, entity, action,
before/after values and request id. Auditing is automatic for new models, not an
opt-in per feature.

**Why.** Volunteer committee turnover means the person who made a change may be
unreachable when it is questioned.

**Enforcement.** A Prisma client extension writes to `audit_log` on every create,
update or void for registered models; financial and stock tables additionally carry
a database trigger as a backstop. A coverage test fails when a new model is not
registered.

---

## Article 6 — Authorisation is server-side

**Statement.** Every endpoint asserts a named permission. Hiding a button in the UI
is never a control. Permission strings follow `module.entity.action` and are typed
in `packages/shared`, so a typo is a compile error.

**Why.** A club volunteer on a shared laptop with browser dev tools open is a
realistic scenario.

**Enforcement.** `@RequirePermission(...)` decorator plus a global guard on every
route; a permission-matrix test enumerates endpoint × role and fails when an
endpoint is unguarded.

---

## Article 7 — The money path survives a flaky network

**Statement.** Every money-mutating request accepts an `Idempotency-Key` and is
safe to retry. A dropped connection must never produce a duplicate payment, sale or
registration. Full offline operation is **not** an MVP promise; idempotent retry is.

**Why.** Club venues have unreliable connectivity and volunteers are collecting
cash on a phone at a table. Double-charging a parent is the failure the club will
never live down.

**Enforcement.** An `idempotency_record` table stores key, request fingerprint and
the response already returned; a retry test replays the same key and asserts one
record exists.

---

## Article 8 — Privacy by design

**Statement.** Personal data is collected only where a rule needs it, at the least
granularity that satisfies the rule. **A date of birth is not collected unless a
specific rule requires it.** Minors are first-class: guardian relationships, consent
and restricted visibility are modelled explicitly. PII columns are tagged and
excluded from logs. Deletion follows the documented retention schedule, except where
Article 4 forbids it — there the record is anonymised instead.

**Why.** A chess club holds children's names, ages, addresses and guardians' phone
numbers — and usually more than it needs. Every field not collected is a field that
cannot leak, and cannot be argued about at renewal time.

**Enforcement.** A logging interceptor redacts tagged fields; a test asserts no
tagged field appears in log output; every PII field in a plan must state its
purpose and retention.

---

## Article 9 — Boring, operated-by-volunteers technology

**Statement.** The stack is NestJS + Prisma + PostgreSQL on the backend, Next.js on
the frontend, one shared TypeScript package. No additional infrastructure component
is added without an ADR: no message broker, no cache layer, no second datastore, no
microservices. Deployment must be restorable by a volunteer from a written runbook.

**Why.** The system must outlive the enthusiasm of any single member, including the
one who builds it.

**Enforcement.** Every `plan.md` lists dependency additions explicitly; adding one
requires an ADR and a stated operational cost.

---

## Article 10 — Numbers are proven with worked examples

**Statement.** Every calculation — proration, ageing buckets, weighted average
cost, prize splits, ledger totals — is tested against hand-computed figures from
the club's own data, not merely round-tripped through the implementation.

**Why.** A test that asserts the code agrees with itself catches nothing.

**Enforcement.** Unit tests for financial logic must contain the arithmetic in the
test body or an adjacent comment.

---

## Article 11 — Ubiquitous language

**Statement.** Code identifiers, database models, API fields and UI labels use the
terms defined in `docs/glossary.md`. If a concept is needed and has no term, add the
term first, then write the code.

**Why.** "Fee", "dues", "subscription" and "subscription fee" drifting apart is how
reporting bugs are born.

**Enforcement.** Glossary additions are a required spec section; review rejects
synonyms for established terms.

---

## Article 12 — Every feature ships deployable

**Statement.** At the end of every feature, the system builds, migrates, runs and
passes smoke checks. No feature leaves a half-applied migration, a flag forgotten in
place, or a table nobody reads.

**Why.** Features are delivered by whoever has time that month; there is no
guarantee of a following sprint.

**Enforcement.** `tasks.md` definition of done; migrations are forward-only and the
application — not history — is what rolls back.

---

## Article 13 — Time is explicit

**Statement.** Timestamps are stored as `timestamptz` in UTC. The club's timezone
lives in organisation settings. Every date-boundary rule — membership year start,
proration cut-off, financial period, document-numbering year — is computed in club
local time through a single `ClubClock` service. No domain code calls `new Date()`
directly.

**Why.** A payment recorded at 23:40 on 31 December must land in the correct
financial year, and a server in another region must not change that.

**Enforcement.** Lint ban on `new Date()` outside `ClubClock`; boundary tests at
29 February, 31 December, month ends and the proration cut-off.

---

## Article 14 — Identity is not Person

**Statement.** A `Person` exists whether or not they can log in. Accounts are for
staff, committee, coaches, arbiters, volunteers and adults who opt in. Juniors are
`Person` records managed through a guardian. No domain feature may assume a
`Person` has credentials.

**Why.** Authentication is email-based, and most junior members do not have an email
address. Treating member and user as one table would block registration of exactly
the age group the club most wants to grow.

**Enforcement.** Separate `person` and `user_account` tables joined optionally;
every spec must state whether a capability requires an account.

---

## Article 15 — Tenant isolation is structural

**Statement.** `Organization` is a first-class entity. Every tenant-scoped table
carries `org_id` from its first migration. Every unique constraint and document
sequence is keyed by organisation. Queries are scoped automatically; no feature
passes `org_id` around by hand.

**Why.** Adding organisation scoping after membership, stock and events exist means
touching every table, every query and every report. Adding it now costs one column.

**Enforcement.** A Prisma extension injects the active `org_id` on write and filters
on read from the authenticated context; PostgreSQL row-level security is enabled as a
backstop; a test asserts a second organisation's data is invisible.

---

## Article 16 — One person must be able to run the club

**Statement.** The club is currently operated by a single person, and the system must
be completely usable by that person. No rule, workflow or approval step may require
two distinct account holders unless the organisation explicitly enables that control;
the default is single-person operation. The last remaining administrator can never be
locked out, deactivated, or left without a documented recovery path. Every core
operation must be completable by one person, on a phone, in the order they actually
do it.

**Why.** Rules written for a committee of ten become daily blockers for an operator of
one — an approval threshold nobody else can satisfy is simply a stopped system. The
club must not be held hostage by the absence of a second signature.

**Enforcement.** A solo-operator smoke test starts from a fresh installation and, with
one account only, sets up the club, creates a member, issues a numbered document,
adjusts stock and takes an event registration — with no second approval and no second
login. Last-administrator protection and break-glass recovery are tested rules, and
the runbook contains the recovery procedure.

---

## Amendment log

| Version | Date | Change | Proposer |
|---|---|---|---|
| 1.0 | 2026-12-08 | Ratified with 15 articles | |
| 1.1 | 2026-12-08 | Added Article 16 (one person must be able to run the club); Article 8 tightened so a date of birth is not collected unless a rule needs it | |


