# NNN — <Feature name>

| Field | Value |
|---|---|
| Spec ID | NNN |
| Status | draft / review / approved |
| Phase | MVP / v2 / v3 |
| Depends on | NNN, NNN |
| Related ADRs | ADR-NNN |
| Owner | |
| Last reviewed | YYYY-MM-DD |

> **This document describes WHAT and WHY only.** No frameworks, no table names, no
> library choices, no API shapes — those belong in `plan.md`. If you find yourself
> writing a column type here, stop.

---

## 1. Problem & intent

Why this feature exists. What breaks today without it. What a volunteer currently
does by hand in Excel or on paper. 2–6 sentences.

## 2. Users & stories

One line per story, numbered `US-NNN-NN` (NNN = feature number).

- `US-NNN-01` — As a **<persona>**, I can **<capability>**, so that **<outcome>**.
- `US-NNN-02` — As a **<persona>**, I can **<capability>**, so that **<outcome>**.

Personas must come from the glossary / permissions spec: member, guardian, coach,
arbiter, committee member, treasurer, shop volunteer, admin, sole operator. Use
*sole operator* (not committee) as the default persona — the club is run by one
person (constitution Article 16).

## 3. In scope / Out of scope

**In scope**

- ...

**Out of scope** (be explicit — this list prevents scope creep)

- ...

## 4. Business rules

Rules are numbered `BR-NNN-NN`, must be **independently testable**, and must not
depend on UI wording. If a rule has a threshold, name the threshold.

- `BR-NNN-01` — ...
- `BR-NNN-02` — ...

## 5. Data entities touched

List the domain entities read or written. Use glossary names, not table names.

| Entity | Created | Read | Updated | Voided |
|---|---|---|---|---|
|  |  |  |  |  |

## 6. Screens / surfaces

Which surfaces this feature adds or changes, and who sees them.

| Surface | Persona | Purpose |
|---|---|---|
|  |  |  |

## 7. Acceptance criteria

Every story gets at least one criterion, written **Given / When / Then**.
`AC-NNN-NN` must reference the story or rule it proves.

- `AC-NNN-01` (proves `US-NNN-01`) — Given ..., when ..., then ...
- `AC-NNN-02` (proves `BR-NNN-02`) — Given ..., when ..., then ...

Money and date criteria must use **real numbers and real dates** from the club's
own calendar, not placeholders.

## 8. Reporting & ledger impact

- Reports created or changed by this feature.
- Accounts / journals posted (must be consistent with constitution Article 3).
- Documents numbered (`SUB-`, `RCP-`, `SALE-`, `EXP-`, …).
- Write "None — this feature does not move money" if that is the truth.

## 9. Permissions

| Permission string | Roles granted by default |
|---|---|
| `<module>.<entity>.<action>` | |

Follow the `module.entity.action` convention (constitution Article 6).

## 10. Open questions

Park every unresolved domain question here. A spec may be **approved** with open
questions, but `plan.md` may not be written until each one is either resolved or
explicitly deferred with a named phase.

- `OQ-NNN-01` — <question> — *status: open / resolved (answer, date) / deferred to NNN*

## 11. Glossary additions

New or refined terms this feature introduces. These must be merged into
`docs/glossary.md` before the spec is marked approved (constitution Article 11).

| Term | Code identifier | Definition |
|---|---|---|
|  |  |  |

---

## Review checklist

- [ ] Every story has an acceptance criterion.
- [ ] Every business rule is testable and has a stable ID.
- [ ] Out-of-scope list is non-empty (if empty, rethink the boundary).
- [ ] No technology, schema, or API detail appears in this document.
- [ ] Glossary additions listed.
- [ ] Open questions logged, none silently ignored.
- [ ] No rule requires two distinct account holders unless the organisation opts in
      (Article 16).
- [ ] Personal data is held to the minimum — no date of birth unless a rule needs it,
      and no field whose purpose and retention are unstated (Article 8).
