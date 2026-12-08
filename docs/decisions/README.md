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
| ADR-005 | The minimal person record holds no date of birth | accepted 2026-12-08 | Constitution Article 8 |
| ADR-006 | One host, Docker Compose, and backups we have actually restored | accepted 2026-12-08 | — (resolves `OQ-001-01`) |

ADR-001 to ADR-003 were written with `plan.md` for spec 001, because Article 1 forbids a plan
for an unapproved spec and those three are decisions *of* that plan. ADR-006 exists because
hosting adds an infrastructure component, which Article 9 requires an ADR to justify.

ADRs 007 and onward are free. The next expected one is the age-capture decision behind
`OQ-001-07`, which is answered in 002 — not by editing ADR-005.