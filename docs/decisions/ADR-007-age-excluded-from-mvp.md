# ADR-007 — Age is excluded from the platform in MVP

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | ADR-005 (resolves its deferred `OQ-001-07`) |
| Supersedes | — |

## Context

ADR-005 kept a date of birth out of the minimal person record and deferred the remaining
question — how to capture *some* age signal for junior dues, guardian rules and
age-limited sections — to spec 002 as `OQ-001-07`. Three candidates were on the table: an
age band per season (`u8`…`u18`, `adult`), a birth year with no day or month, or a full
date of birth held only where a tournament required one.

Reviewing the MVP feature list before 002 was written showed that **no MVP rule actually
needs a numeric age**:

- Junior dues are a `membershipCategory` (Junior is a category carrying a fee), not a
  computation over a birthday.
- Guardian relationships and consent attach to `isJunior` as a classification, which a
  secretary asserts when creating the membership.
- No MVP feature validates age eligibility for anything. Age-limited event sections arrive
  with 009, and FIDE age sections with 010 — both after MVP.

So the question was not "which age representation?", it was "why is there an age field at
all?".

## Decision

1. **No age value is captured or stored anywhere in MVP** — no date of birth, no birth
   year, no age band — on `person` or on any other record. `BR-001-28` states this, and
   `T-001-05` asserts the absence of the column in a migration test.
2. **`isJunior` stays a manual classification** recorded on the membership or registration
   that needs it. Nothing derives it from an age, and nothing stores an age to derive it
   from.
3. **`OQ-001-07` is resolved as out of scope**, not deferred. 002 inherits no age question.
4. **The escape hatch is narrow and named.** A future feature that genuinely needs an age
   (009 age-limited sections, 010 FIDE age sections) must raise its own question, record
   its own business rule and acceptance criterion, and store the value **on its own entry
   record — never on the person** — with its own ADR. This is the mechanism ADR-005 already
   described; this ADR fixes *when* it fires.
5. **No constitutional amendment.** Article 8 permits personal data only where a rule needs
   it, at the least granularity that satisfies it. Excluding age is stricter than that, so
   the article is unchanged and the amendment log gets no entry.

## Consequences

Positive:

- The most sensitive field a junior record can hold is not stored, not exported, not
  screenshotted and not leaked — the minimisation argument in ADR-005 is completed rather
  than postponed.
- No age logic can drift from a birth date mistyped years earlier, and no seasonal
  re-derivation job is needed.
- 002 gets simpler: guardians, consent, contact points, households and duplicate handling,
  with no data-model side quest.

Negative, accepted:

- An age-limited event section cannot be machine-validated until 009 introduces its own age
  field, so a registrar asserts eligibility by hand. The club runs few such sections, and a
  wrong birth date propagates silently for years — the hand check is the cheaper error.
- If a family disputes a junior rate, the evidence is the recorded category rather than a
  birth date. That is the same position ADR-005 already took.
- 009 and 010 will each have to pay for an age field when they arrive. That cost is
  deliberate: it is paid by the feature that benefits, at the granularity it needs.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Age band per season on `person` (the previous recommendation in `OQ-001-07`) | Still personal data with no MVP rule requiring it; and it is a property of a period or an entry, not of the human |
| Birth year only on `person` | Same objection, less precision: the worst of both |
| Full date of birth, held only where a tournament requires it | Requires the field to exist for everyone; Article 8 forbids collecting it before a rule needs it |
| Keep `OQ-001-07` deferred to 002 as originally planned | Defers a question with no MVP consumer, and blocks 002's approval on a decision nobody needs yet |
| Ask the club for an `isJunior` boolean *and* an age band "just in case" | A field collected for a hypothetical rule is exactly what Article 8 exists to prevent |

## Links

- `docs/decisions/ADR-005-minimal-person-no-date-of-birth.md` — the decision this one completes
- `docs/constitution.md` — Article 8 (privacy by design), Article 11 (ubiquitous language)
- `specs/001-platform-foundation/spec.md` — `BR-001-28`, `AC-001-13`, `OQ-001-07`
- `specs/README.md` — catalogue v0.3, feature 002 scope
- `docs/glossary.md` — `person`, `isJunior`
