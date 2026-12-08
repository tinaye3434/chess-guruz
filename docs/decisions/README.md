# Decision records

One file per decision that is expensive to reverse. Format: context, decision,
consequences, alternatives considered. An ADR is written **before** the code that depends
on it and is never edited afterwards — a reversal is a new ADR that supersedes the old one.

| ADR | Decision | Status | Amends |
|---|---|---|---|
| ADR-001 | Money as integer minor units plus ISO-4217 currency | accepted 2026-12-08 | — |
| ADR-002 | One service writes the ledger | accepted 2026-12-08 | — |
| ADR-003 | Tenancy uses a scoping extension plus forced row-level security | accepted 2026-12-08 | — |
| ADR-004 | Single-operator operation is the default | accepted 2026-12-08 | Constitution Article 16 |
| ADR-005 | The minimal person record holds no date of birth | accepted 2026-12-08 · amended by ADR-007 | Constitution Article 8 |
| ADR-006 | One host, Docker Compose, and backups we have actually restored | accepted 2026-12-08 | — (resolves `OQ-001-01`) |
| ADR-007 | Age is excluded from the platform in MVP | accepted 2026-12-08 | ADR-005 (resolves `OQ-001-07`) |
| ADR-008 | No postal address in MVP | accepted 2026-12-08 | spec 002 (resolves `OQ-002-03`) |

ADR-001 to ADR-003 were written with `plan.md` for spec 001, because Article 1 forbids a plan
for an unapproved spec and those three are decisions *of* that plan. ADR-006 exists because
hosting adds an infrastructure component, which Article 9 requires an ADR to justify.
ADR-007 exists because ADR-005 left `OQ-001-07` open for 002, and the answer turned out to be
"no MVP rule needs an age" — a reversal of the deferral, so a new ADR rather than an edit.
ADR-008 exists because 002's postal address (`BR-002-07`) describes five columns that
migration `0001` — written before 002 is approved — cannot hold, and no MVP rule reads an
address. Like ADR-007 it excludes a field rather than modelling one, and it is decided before
the table is created rather than after.

ADR-009 and onward are free. The next expected one is the ledger implementation in 003, which
must satisfy ADR-002's "one writer" rule against real postings.