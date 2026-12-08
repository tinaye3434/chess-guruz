# ADR-002 — One service owns the ledger

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | — (implements Constitution Article 3) |
| Supersedes | — |

## Context

Five features already planned will move money: dues (005), counter sales (008), event entry
fees (009), general expenditure and sponsorship (003, 015), and prize payouts (010). Each
one needs to know its own facts — which member paid which period, which invoice a payment
settles, which sale line was refunded.

What none of them may do is keep its own idea of the club's cash position. The classic
club failure is: the membership module says R 4 250 collected, the shop says R 1 900, the
treasurer's cashbook says R 6 000 in the tin, and nobody can reconcile three numbers that
are each *almost* right. Once that happens the system is abandoned and the spreadsheet
comes back.

The question 001 must settle — before 003 writes any of it — is where the boundary sits,
so that 003 cannot invent a parallel truth and 008 cannot quietly add a `total_cash`
column to `counter_sale`.

## Decision

1. There is exactly one ledger: `journal_entry` and `journal_line`, double-entry, balanced
   to zero by `LedgerService`.
2. **Only `LedgerService` writes those tables.** It is the only module allowed to import
   the Prisma models for them; a module-boundary lint rule and a code-review checkpoint
   enforce it. No other module has write access to the ledger tables.
3. Domain modules own their own records (`payment`, `receipt`, `counterSale`,
   `registration`, `expense`) and call `LedgerService.post(tx, posting)` **inside the same
   database transaction** that writes them. Either both land or neither does.
4. The posting contract is declared in `packages/shared` as `LedgerPosting` (plan §7) and
   carries `sourceModule`, `sourceEntityId`, `occurredAt` from `ClubClock`, an optional
   `documentNumber`, and `debit`/`credit` lines of `Money`.
5. Idempotency of posting is structural: `UNIQUE (org_id, source_module, source_entity_id)`
   on `journal_entry`. A retried event cannot post twice even if the HTTP idempotency
   record has expired.
6. No module stores a money total that is meant to be authoritative. Balances (dues
   outstanding, till expected cash, stock value) are **derived** queries over ledger or
   movement rows, never a maintained column.
7. 001 creates no journal tables and posts nothing. It fixes the contract, ships `Money`,
   `ClubClock` and `DocumentNumberService`, and leaves the implementation to 003, which
   also seeds the chart of accounts.

## Consequences

Positive:

- One answer to "how much money does the club have?", provable by the report that nets to
  zero.
- A feature can be written without thinking about accounting: it describes its own event
  and the posting shape, and the ledger does the rest.
- Reversals and voids are uniform across modules because they are ledger concepts, not
  module-specific patches.

Negative, accepted:

- Every money-moving feature has an extra dependency on `LedgerService` and must post in
  the same transaction, which makes transaction boundaries a design concern rather than an
  implementation detail.
- A slow or buggy ledger blocks the sale. This is the correct failure mode for money, but
  it means 003 must be genuinely finished before 008 starts.
- Derived balances cost a query each. At club volume that is nothing; if a report ever gets
  slow the answer is an index or a materialised view, not a cached mutable total.
- `001` deliberately ships an unimplemented contract, which is a small amount of unused code
  that must not rot before 003 lands.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Each module writes its own journal rows | Guarantees the drift this ADR exists to prevent; nothing stops two modules disagreeing |
| Modules publish events to a queue; a worker posts | Adds a broker (Article 9 forbids without an ADR), and the posting is no longer in the same transaction as the sale |
| Ledger as a separate service with its own database | Two datastores, distributed transactions, and a network hop on a club-night cash sale |
| A single `transaction` table that every module appends to | Loses double entry, so "where did the money go" cannot be answered, and reconciliation stops netting to zero |
| Store `account_balance` columns and update them | Derived state that can disagree with its own history; the classic "balance is wrong but the entries are right" ticket |

## Links

- `docs/constitution.md` — Article 3, Article 4
- `docs/glossary.md` — `ledger`, `journalEntry`, `journalLine`, `chartOfAccount`, `reversal`
- `specs/001-platform-foundation/spec.md` — §8 (no postings), `AC-001-09`
- `specs/001-platform-foundation/plan.md` — §7 (the contract 003 implements)
- `specs/README.md` — feature 003 owns the implementation; 008 and 009 consume it
