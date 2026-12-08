# ADR-005 — The minimal person record holds no date of birth

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | Constitution Article 8 (privacy by design) |
| Supersedes | — |
| Amended by | ADR-007 — age capture excluded from MVP (2026-12-08) |

## Context

Spec 001 first included a date of birth in the minimal person record, on the assumption
that junior status would be derived from it. The club has asked for the person record to
stay minimal, and Article 8 already says personal data is collected only where a rule
needs it.

Two facts collide. Child members are the club's main growth area and tournaments need age
sections, so *some* age signal is unavoidable. But a stored birth date is the most
sensitive field a junior record can hold, and it leaves the building with every export,
spreadsheet and screenshot.

## Decision

1. The minimal `person` record is a name plus contact points. No date of birth
   (`BR-001-28`).
2. Any age-dependent rule uses the least granular value that satisfies it. The exact
   mechanism is decided by the feature that needs it: 002 for membership dues and
   guardian rules, 010 for event sections (`OQ-001-07`).
3. Article 8 is amended so a date of birth is not collected unless a rule requires it.

## Consequences

Positive:

- The most sensitive junior field is not stored at all.
- Age logic cannot silently drift from a birth date entered wrongly years ago.
- Every future field request must name the rule that needs it before it gets a column.

Negative, accepted:

- Junior eligibility becomes a stated classification rather than a derivation, so it is
  re-confirmed each season instead of computed.
- 002 carries an unresolved question (`OQ-001-07`): age band, birth year, or manual entry.
  *(Resolved by ADR-007: excluded from MVP entirely.)*
- A future FIDE-rated event needing an exact date of birth will require a narrow, named
  rule and its own ADR.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Keep the full date of birth on the person | Breaks minimisation for every adult member who never needs one |
| Store birth year only as the platform default | Still personal data, still needs a rule; kept as a candidate inside 002 instead *(closed by ADR-007: not stored anywhere in MVP)* |
| Store an age band on the person | Wrong home: age band describes a membership period or a tournament entry, not the human |

## Links

- `docs/constitution.md` — Article 8
- `specs/001-platform-foundation/spec.md` — `BR-001-28`, `AC-001-13`, `OQ-001-07`
- `docs/glossary.md` — `person`, `isJunior`