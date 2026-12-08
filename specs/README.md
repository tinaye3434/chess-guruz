# Specifications

Spec-driven development index for chess-guruz. Read `docs/constitution.md` and
`docs/glossary.md` before writing or reviewing any spec in this folder.

## Workflow

1. `spec.md` — what and why. Approved by the club before anything is built (Article 1).
2. `plan.md` — how. Resolves the spec's open questions, records ADRs, names the tables.
3. `tasks.md` — ordered, testable work. Every task cites the rule or criterion it serves.
4. Code. A rule with no acceptance criterion is a wish; a criterion with no task is a gap.

Status values: `draft` → `review` → `approved` → `implemented`. Only an `approved` spec
may be planned; only an `implemented` spec may be closed.

## Feature catalogue (v0.3)

The order is deliberate. The ledger must exist before anything posts to it, people must
exist before memberships, and stock must exist before a counter sale can be believed.
`001`–`009` are what the club needs to run on the system; `010` onward extend it.

| ID | Feature | Phase | Depends on | Notes |
|---|---|---|---|---|
| 001 | Platform foundation | MVP | — | Organisation, identity, permissions, audit, club clock, money, numbering, document rendering. **Spec approved; `plan.md` + `tasks.md` written** |
| 002 | People & households | MVP | 001 | Full person, guardian, consent, contact points, households, duplicate handling. **No age capture** — `OQ-001-07` resolved as out of scope. **`spec.md` drafted 2026-12-08, awaiting club review** |
| 003 | Finance core | MVP | 001 | Chart of accounts, `LedgerService`, payments, **receipting**, cashbook, period lock (ADR-002) |
| 004 | Membership categories & periods | MVP | 002, 003 | Categories, periods, proration policy, member numbers |
| 005 | Dues billing & collection | MVP | 004 | Dues, arrears, ageing, grace, renewals, statements of account |
| 006 | Retail catalogue & price lists | MVP | 001 | Products, variants, SKUs, public and member prices |
| 007 | **Stock control** | **MVP** | 006 | Purchase orders, goods received, stock movements, stock takes, reorder levels, weighted average cost |
| 008 | Counter sales & till sessions | MVP | 003, 006, 007 | Sales, discounts, refunds, till reconciliation, a receipt for every sale |
| 009 | Events & registrations | MVP | 002, 003, 007 | Events, sections, entry fees, walk-ins, waitlists, withdrawals |
| 010 | Tournament operations | v1.1 | 009 | Pairings, results, standings, chess-results export; `OQ-001-05` (offline desk) resolves here |
| 011 | Club assets & venues | v1.1 | 001 | `clubAsset` register, equipment condition, venue hire costs |
| 012 | Finance reporting | v1.1 | 003, 004, 005, 008 | Statements, event P&L, member statements, export for the accountant |
| 013 | Notifications | v2 | 002 | Email first, SMS later; always opt-in per person |
| 014 | Member self-service portal | v2 | 004, 006, 009 | Members see their own dues and enter events themselves |
| 015 | Sponsors & fundraising | v2 | 003 | Sponsor records, invoiced income, recognition |
| 016 | Data import from spreadsheets | v2 | 002, 004, 007 | Must run after stock exists, or opening quantities have nowhere to land |
| 017 | Coaching & academy | v2 | 002, 009 | Coaching sessions, coach pay, learner progress |
| 018 | Pairing engine | v2 | 010 | Until then results are exported only, never generated in-house |

## What changed in v0.3

- **Age is excluded from the platform entirely.** No date of birth, no birth year and no
  age band is stored — not on `person`, not anywhere else. `OQ-001-07` is resolved as out
  of scope rather than deferred: no MVP rule needs a numeric age, because junior dues come
  from a `membershipCategory`, not from a birthday. Junior status stays as a manual
  `isJunior` classification on the membership or registration that needs it. If a later
  feature genuinely needs an age (009 age-limited sections, 010 FIDE age sections), the
  value lives on that feature's own entry record, with its own rule and its own ADR
  (ADR-005).
- 002 therefore loses its age question and keeps the rest of its scope: guardians,
  consent, contact points, households and duplicate handling.

## What changed in v0.2

- **Stock control is MVP (007), not v2.** The club sells kit at the counter; without stock
  movements a sale cannot be trusted and valuation is guesswork. Sales (008) therefore
  depend on 007 rather than the other way round.
- **Receipting is a first-class capability of 003**, and 001 supplies the numbering and
  rendering it needs. Every payment path in every feature must be able to issue a
  numbered receipt for the money it took.
- **The person record is minimal and holds no date of birth.** ~~Age is captured by the
  feature that needs it, decided in 002 (`OQ-001-07`).~~ *Superseded in v0.3: age is
  excluded from the platform entirely.*
- **The club is run by one person.** Article 16 makes single-operator operation the
  default: no rule may require a second account holder, the last administrator cannot be
  locked out, and the runbook carries a break-glass recovery procedure.

## House rules

- One feature, one vertical slice. A spec that needs a table another feature owns waits
  for that feature instead of creating the table twice.
- Never renumber a feature other documents already reference; take the next free number.
- Every spec ends with section 12 traceability, and every rule must appear in it.
- A spec may only claim `approved` once its section 11 terms are merged into
  `docs/glossary.md`.