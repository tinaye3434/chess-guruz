# ADR-001 — Money is an integer count of minor units

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | — (implements Constitution Article 2) |
| Supersedes | — |

## Context

The club collects dues, entry fees, counter-sale cash and donations, and pays for
equipment, venue hire, arbiters and prizes. Every one of those amounts has to add up the
same way a year later, in a report, in a receipt handed to a parent, and in a spreadsheet
the accountant keeps outside the system.

Two failure modes are cheap to design out and expensive to fix later:

- A binary floating-point `amount` loses cents at the third or fourth addition. Duplicate
  totals that differ by `0.01` destroy trust in the whole ledger.
- A decimal type (`NUMERIC`, `Decimal`, JavaScript `decimal.js`) is *correct* but has no
  single canonical representation across PostgreSQL, TypeScript, JSON and the browser.
  Every boundary becomes a place where `20.00`, `20` and `"20.00"` are all "the same
  amount" and comparisons quietly drift.

We also need a ceiling. Money in a chess club is small, but an unbounded integer admits
values that JavaScript cannot represent exactly (`Number.MAX_SAFE_INTEGER` is
`9 007 199 254 740 991`), and a silently rounded amount is worse than a refused one.

## Decision

1. Every money value is `{ amountMinor: number; currency: string }` where `amountMinor` is
   an **integer count of minor units** (cents), and `currency` is an ISO-4217 code.
2. Stored as `amount_minor BIGINT NOT NULL` plus `currency CHAR(3) NOT NULL` on every
   money row. The currency is stored on the row even though an organisation has exactly one
   currency, so multi-currency is later a policy change rather than a migration.
3. `BIGINT` is a *storage* choice; the **policy ceiling is `2 147 483 647` minor units**
   per value (`21 474 836.47` major units), enforced in the shared `Money` constructor and
   mirrored by a `CHECK (amount_minor BETWEEN 1 AND 2147483647)` on money tables. Column
   width and policy are deliberately not the same number: a wider column lets aggregates
   exceed the per-value ceiling without becoming a second decision.
4. Serialised over the API as a JSON number (never a string). Because the cap stays below
   `2^31 < 2^53`, every amount and every sum of a plausible number of amounts is exactly
   representable in JavaScript.
5. Arithmetic happens only inside the `Money` value object in `packages/shared`. `add`,
   `subtract` and `multiply` re-check the ceiling and throw `MONEY_OVERFLOW`; there is no
   `divide` (proration lives in the feature that owns the rule, and returns `Money`).
6. Rounding policy lives in exactly one module (`packages/shared/src/money/rounding.ts`),
   documented as "half away from zero at the minor unit". No feature rounds on its own.
7. Amounts above the ceiling are **rejected at the API boundary** with `MONEY_OVERFLOW`
   (422). They are never truncated, coerced or clamped.
8. `Money` refuses to combine two different currencies (`MONEY_CURRENCY_MISMATCH`).

## Consequences

Positive:

- Cents cannot be lost. Integer addition is associative and exact, so any order of
  aggregation gives the same total.
- No boundary format negotiation: a JSON number in, a JSON number out, and the database
  column is the same number.
- The ceiling is one constant in one file, with one error code and one test.
- Reports can sum with SQL `SUM()` (which returns `bigint`) without a cast surprise.

Negative, accepted:

- Every developer has to remember that `1000` means `10.00`. Mitigated by the type: raw
  numbers are not accepted by `Money` consumers, and `formatMinor()` is the only
  display path.
- Percentages, proration and discounts produce non-integer intermediate values. Each such
  feature must state its rounding point explicitly in its own spec — the shared helper
  makes the choice visible, not automatic.
- A club that ever needs amounts above ~21 million major units would require a new ADR.
  That is a deliberate tripwire, not an oversight.
- Spreadsheet exports must render the amount in major units with two decimals and a
  currency, so the export path uses `formatMinor()` rather than dividing by 100 inline.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| `NUMERIC(12,2)` / `Decimal` | Correct but ambiguous across four runtimes; invites `==` comparisons on decimals and a rounding decision per call site |
| `FLOAT`/`DOUBLE` | Loses cents; not negotiable for a treasurer's records |
| Store major units as integers (`20` for `20.00`) | Cannot represent `20.05` at all |
| String amounts in JSON (`"20.00"`) | Makes every arithmetic site a parse site, and JS clients will still coerce to number somewhere |
| `int4` column | Caps *sums* at 2.1 billion minor units (~21 million in a report total), which is a reporting bug waiting for a busy year |
| No ceiling (trust `BIGINT`) | Silent precision loss above `2^53` on the client; a refusal is diagnosable, a rounding is not |

## Links

- `docs/constitution.md` — Article 2
- `docs/glossary.md` — `Money`, `amountMinor`, `currency`
- `specs/001-platform-foundation/spec.md` — `BR-001-16`, `AC-001-12`
- `specs/001-platform-foundation/plan.md` — §1 decision 1, §9 worked example
