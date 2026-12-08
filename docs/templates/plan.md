# NNN — Implementation plan

| Field | Value |
|---|---|
| Spec | `specs/NNN-<name>/spec.md` (must be `Status: approved`) |
| Status | draft / review / approved |
| Stack | NestJS + Prisma + PostgreSQL, Next.js, `packages/shared` |
| Last reviewed | YYYY-MM-DD |

> **This document describes HOW.** It may only be written once the spec is
> approved. Anything irreversible gets an ADR in `docs/decisions/`.

---

## 1. Decisions & tradeoffs

| # | Decision | Alternatives rejected | Why | ADR |
|---|---|---|---|---|
| 1 |  |  |  | ADR-NNN |

## 2. Data model delta

Prisma models added or changed. Every tenant-scoped model carries
`org_id uuid` + index (constitution Article 15). No deletes on financial or stock
tables (Article 4).

```prisma
model Example {
  id     String @id @default(uuid()) // uuid v7
  orgId  String @map("org_id")
  // ...
  @@unique([orgId, localKey])
  @@map("example")
}
```

Constraints, indexes and on-delete behaviour that matter:

| Table | Constraint | Reason |
|---|---|---|
|  |  |  |

## 3. State machines

For every entity with a lifecycle, list states and legal transitions. Illegal
transitions must be rejected server-side, not hidden in the UI.

```
draft ──submit──> pending ──approve──> active ──resign──> resigned
                     │                    │
                     └──reject──> draft   └──lapse──> lapsed
```

## 4. API surface

| Method | Path | Permission | Idempotent | Notes |
|---|---|---|---|---|
| POST | `/v1/...` | `module.entity.action` | yes (Idempotency-Key) | |

Money-mutating `POST` must accept `Idempotency-Key` (Article 7).
Error responses use the shared envelope: `{ code, message, details[] }`.

## 5. Domain logic notes

Fee/proration/valuation algorithms, rounding, boundary conditions, and the
exact place each rule from `BR-NNN-*` is enforced (service, DB constraint, or
both). Call out any rule that cannot be enforced in one place.

## 6. Validation & error codes

| Code | HTTP | Meaning | Shared enum entry |
|---|---|---|---|
|  |  |  |  |

## 7. Ledger postings produced

Only the `LedgerService` writes these (Article 3). Show account × debit/credit
per domain event.

| Domain event | Debit account | Credit account | Amount basis |
|---|---|---|---|
|  |  |  |  |

## 8. Migrations

Forward-only, never edited after merge. Includes seed data where the feature
needs reference rows (chart of accounts, payment methods, categories).

| Migration | Purpose | Seed | Reversible? |
|---|---|---|---|
|  |  |  |  |

## 9. Test plan

- **Unit** — one per business rule, with hand-computed worked examples (Article 10).
- **Integration** — API + Prisma + Postgres against a disposable database.
- **E2E** — only for journeys that move money or stock.
- **Solo-operator smoke test** — the main journey completes with one account, no
  approval step and no second login (constitution Article 16).
- **Permission matrix test** — every endpoint × every role must assert allow/deny.

| Rule / story | Test type | File |
|---|---|---|
|  |  |  |

## 10. Rollout & rollback

Deployment order, feature flags, backfill steps, and what to do if it goes wrong.

## 11. Risks & out-of-plan items

Risks with mitigations. Anything discovered that is out of scope becomes a **new
feature folder**, never a silent widening of this plan.
