# ADR-004 — Single-operator operation is the default

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | Constitution Article 16 (new), Article 8 (personal-data minimisation) |
| Supersedes | — |

## Context

The club is currently run by one person, who is at the same time the administrator,
treasurer, secretary, shop keeper and arbiter. Spec 001 was drafted assuming a committee:
an approval threshold on expenditure, a second signature on a payment, a separate person
to verify a cash count.

That assumption fails on day one. An approval threshold nobody else can satisfy is not a
control, it is an outage. Worse, rate-limiting (`BR-001-10`) applied to the *only*
administrator leaves the club locked out of its own records with no way back in.

At the same time the club must not lose the option of dual control: when a second account
holder does appear, the control should switch on without a rewrite.

## Decision

1. Single-person operation is the default operating model (Article 16). No rule, workflow
   or approval step may require two distinct account holders unless the organisation
   explicitly enables dual control.
2. Dual control (`approvalThreshold`, second-person verification of a count or payment)
   is an opt-in organisation setting, off until a second active account exists.
3. The last active account holding `admin` cannot be deactivated or stripped of the role
   (`BR-001-23`).
4. A break-glass recovery path exists in the runbook, is audited, and never rewrites
   history (`BR-001-24`).
5. Every core journey is completable by one person on a phone, proven by a solo-operator
   smoke test (Article 16 enforcement, test plan template).

## Consequences

Positive:

- The system is usable on day one by the only person who will actually use it.
- No feature can quietly introduce a two-person blocker: it fails the spec review
  checklist and the smoke test.
- Losing the single administrator is a recoverable incident, not a closed club.

Negative, accepted:

- Internal control is genuinely weaker while one person holds every role. The audit trail
  (Article 5) becomes the compensating control, so audit completeness matters more here
  than it would in a staffed organisation.
- Dual-control paths stay unexercised until a second account exists and will rot unless
  tests cover them while they are switched off.
- The operator is a single point of failure for knowledge as well as access, so the
  runbook must be written for a successor who has never seen the system.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Keep committee-shaped approvals and grant everything to one account | Produces self-approval that looks like a control but is not, and grinds the workflow for no benefit |
| No roles at all — one all-powerful account | Loses the ability to express least privilege later, and cannot represent a volunteer shop keeper who must not see the ledger |
| Require a second "backup admin" account | Invents a person who does not exist, and in practice the password gets shared |

## Links

- `docs/constitution.md` — Article 16, Article 8
- `specs/001-platform-foundation/spec.md` — `BR-001-22` to `BR-001-24`, `AC-001-17` to `AC-001-19`, `OQ-001-08`
- `docs/glossary.md` — `soleOperator`, `breakGlassRecovery`, `approvalThreshold`