# ADR-008 — No postal address in MVP

| Field      | Value                           |
| ---------- | ------------------------------- |
| Status     | accepted                        |
| Date       | 2026-12-08                      |
| Deciders   | Club operator · maintainers     |
| Amends     | spec 002 (resolves `OQ-002-03`) |
| Supersedes | —                               |

## Context

Spec 002's `BR-002-07` describes a postal address as five fields — line 1, line 2, suburb,
city, postal code — optional, holding "only what a form actually requires". `US-002-03`
exists because "some entry forms ask for one".

Spec 001's plan has already fixed the shape that matters: a contact point is a `type` plus a
single `value` of `VarChar(254)`, and `contact_point` sits in migration `0001`, which is
`T-001-05` — the next thing to be built. Five address fields do not fit in one column. So
before `0001` runs, either the enum carries a `postal` value the model cannot honour, or the
column grows five siblings for a field nothing reads.

What reads an address in MVP? Nothing. Documents print the **organisation's** own details
(the `ORG` template); no template prints a member's address, no report lists one, no rule
validates one, no export requires one. The only stated consumer is a paper form that asks
for it — and a paper form is not a rule.

Article 8 is the tie-breaker, and it cuts both ways, as `OQ-002-03` itself said: personal
data is collected only where a rule needs it, at the least granularity that satisfies it. An
address with no consumer is the "just in case" field the article exists to prevent.

## Decision

1. **No postal address is stored anywhere in MVP.** `ContactPointType` is `email | phone`;
   `contact_point` gains no address columns; no other table carries line 1, line 2, suburb,
   city or postal code.
2. **`OQ-002-03` is resolved as excluded from MVP**, not deferred to 002's plan — the
   schema question is answered here, where the migration is, rather than three features
   later, where the table already exists.
3. **`US-002-03` and `BR-002-07` are deferred, not deleted.** They stay in 002's draft,
   marked as waiting on this ADR, because they describe a real future need — they simply
   have no rule behind them yet, and a story with no consumer is not implemented.
4. **The reintroduction path is structured, and it stays cheap.** Whoever needs an address
   adds **columns** (line 1, line 2, suburb, city, postal code) under its own ADR, in the
   feature that has the form. Re-adding the enum value is
   `ALTER TYPE contact_point_type ADD VALUE 'postal'`: cheap and backward-compatible.
   Removing a value after rows exist is not — which is why the decision is made now, when
   it costs nothing. The string form is rejected explicitly: storing an address in
   `value VarChar(254)` would turn the five-field version into a data migration later, and
   in the meantime it would be an unvalidatable blob every consumer must parse.
5. **No constitutional amendment.** Article 8 permits less collection than it demands, and
   this is less. The amendment log gets no entry.

## Consequences

Positive:

- Migration `0001` ships with no column whose meaning is contested, and 002's review is no
  longer blocked on a schema question that belongs to 001.
- There is no address to leak, redact, export or purge — the minimisation that ADR-005 and
  ADR-007 applied to age now applies to location as well.
- The eventual requirement arrives as a concrete story with named fields, rather than a
  vague column every later feature interprets differently.

Negative, accepted:

- A secretary holding a paper form that asks for an address has nowhere to put it. In
  practice it is kept off-system, which is where the club is today — the platform is not
  making anything worse, it is declining to store something it cannot use.
- 002 cannot be approved as drafted: `US-002-03` and `BR-002-07` are marked deferred when it
  goes to review, and the club must accept that or reopen this ADR.
- A future mailing, envelope printing or membership-form feature will have to pay for the
  address columns. That is the intended allocation: the feature that benefits pays, at the
  granularity it needs.

## Alternatives considered

| Alternative                                              | Why rejected                                                                                                                                                          |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep `postal` in the enum as a single `value` string     | Five fields do not fit in `VarChar(254)`, so the model promises what `BR-002-07` cannot deliver; and it forces every later consumer to parse a free-text blob          |
| Add the five structured columns now                      | No MVP consumer; Article 8; and the granularity question belongs to the feature holding the form, not to a foundation that prints nothing                              |
| Leave the enum as written and decide during 002's plan   | `0001` *is* the decision. Deferring it means shipping one by accident, and unwinding it after rows exist costs a migration instead of a line                            |
| Collect an address only when some form demands one       | That is what `BR-002-07` says; the finding is that no *rule* demands one. "When a form demands it" is the `if` this ADR removes                                       |

## Links

- `docs/decisions/ADR-005-minimal-person-no-date-of-birth.md` and
  `ADR-007-age-excluded-from-mvp.md` — the same pattern: a field excluded from MVP with a
  narrow, named escape hatch rather than a vague deferral.
- `docs/constitution.md` — Article 8 (privacy by design), Article 11 (ubiquitous language).
- `specs/002-people-and-households/spec.md` — `OQ-002-03`, `US-002-03`, `BR-002-04`,
  `BR-002-07`.
- `specs/001-platform-foundation/plan.md` — §2 `contact_point`, `ContactPointType`.
- `specs/001-platform-foundation/tasks.md` — `T-001-05`, the migration that applies this.
- `docs/glossary.md` — `contactPoint`.
