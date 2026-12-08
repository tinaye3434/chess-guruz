# 001 — Platform foundation

| Field | Value |
|---|---|
| Spec ID | 001 |
| Status | approved |
| Phase | MVP |
| Depends on | — (first feature) |
| Related ADRs | ADR-001 money representation · ADR-002 ledger ownership · ADR-003 tenancy & RLS · ADR-004 single-operator operation · ADR-005 minimal person (no date of birth) · ADR-006 hosting & backup topology · ADR-007 age excluded from MVP |
| Owner | Maintainers |
| Last reviewed | 2026-12-08 |

---

## 1. Problem & intent

The club currently runs on spreadsheets, a cash box and WhatsApp. Every one of the
four business areas we are about to build — membership, retail, events and finance —
makes the same four demands: we must know **who** did something, **which club** the
data belongs to, **when** it happened in club time, and we must be able to **prove**
a money figure later.

If each module invents its own answers, we will end up with money that cannot be
reconciled and history that cannot be trusted. This feature establishes those
answers once, as infrastructure every later feature inherits: organisation settings,
identity and permissions, the audit trail, the club clock, the money type, gapless
document numbering, and retry-safe requests.

It deliberately ships **no club business logic**. Members, dues, stock, sales,
events and the ledger each arrive in their own feature. Two capabilities, though, are
core to the club rather than optional extras: **receipting** — every payment recorded
anywhere in the system must be able to produce a numbered receipt — and **stock on
hand** — the club must know what it bought, what it sold and what it still holds.
`001` therefore supplies the numbering and rendering primitives that receipts will
use, and stock tracking is sequenced into the MVP (see `specs/README.md`).

## 2. Users & stories

- `US-001-01` — As an **admin**, I can set up the club once — name, currency,
  timezone, financial-year start month, address, logo — so that every later rule
  uses my club's calendar and currency instead of the server's.
- `US-001-02` — As an **admin**, I can invite a user by email address so that no
  password is ever sent over WhatsApp.
- `US-001-03` — As an **invited user**, I can accept my invitation and set my own
  password.
- `US-001-04` — As a **user**, I can sign in with email and password, and reset my
  password by email when I forget it.
- `US-001-05` — As an **admin**, I can give a user one or more roles (a treasurer
  may also be the arbiter) so that volunteer reality is representable.
- `US-001-06` — As a **committee member**, I can see exactly which actions my roles
  allow, and the system refuses anything else even if the UI is bypassed.
- `US-001-07` — As a **secretary**, I can add a person record without creating a
  login, so junior members who have no email address are still fully recorded.
- `US-001-08` — As an **admin**, I can see an audit trail of who changed what and
  when, for any record.
- `US-001-09` — As a **volunteer on a bad connection**, if I submit the same
  operation twice the club is charged once.
- `US-001-10` — As the **treasurer**, every money document I issue gets a gapless
  number, so my receipt book is defensible in an audit.
- `US-001-11` — As a **maintainer**, a new table automatically gets organisation
  scoping, auditing and a permission check, so no feature can forget them.
- `US-001-12` — As a **maintainer**, I can restore the whole system from a written
  runbook with one command.
- `US-001-13` — As the **sole operator**, I can run the whole system from one account,
  so that waiting for a second person to approve something never blocks a club night
  or a member joining.
- `US-001-14` — As a **maintainer**, I can render any numbered document from stored
  data into a stored PDF, so that receipting in 003 reuses one mechanism instead of
  growing a second numbering scheme.

## 3. In scope / Out of scope

**In scope**

- Monorepo workspaces (`backend`, `frontend`, `packages/shared`), Docker Compose
  with PostgreSQL, `.env` conventions, CI (lint, typecheck, test).
- `Organization` and its settings: name, currency, timezone, financial-year start
  month, contact details, logo; org-scoping extension and RLS backstop.
- Identity: minimal `person` record (name and primary contacts only — **no date of
  birth**, per Article 8), `user_account`, optional link between them.
- Authentication: email + Argon2id password, invitation flow, reset flow,
  rate-limiting and lockout.
- Authorisation: roles, permissions, many-to-many assignment, union resolution,
  `@RequirePermission` guard, typed permission catalogue in `packages/shared`.
- Audit trail: automatic on every registered model, append-only, viewable.
- `ClubClock` service; UTC storage; club-local date helpers and boundary tests.
- `Money` value object and its serialisation contract; integer minor units
  throughout, including error cases (overflow rejected, never truncated).
- Gapless document numbering per `(organisation, type, year)`.
- Idempotency for money-mutating requests.
- Error envelope, pagination/filter/sort contract, health endpoint, seed script.
- Runbook: deploy, back up, restore, rotate secrets, **and the break-glass recovery
  procedure** for a locked-out sole administrator (Article 16).
- Solo-operator operation: last-administrator protection, no rule that requires a
  second person, and every foundation surface usable by one person on a phone.
- Document rendering: one platform service that turns a numbered document record plus
  a template into a stored artefact, and stores a reprint as `COPY`. Receipt *policy* —
  when a receipt is issued and what it says — belongs to 003; `001` supplies the shared
  mechanism so receipting is designed in rather than bolted on later.

**Out of scope** (each belongs to a later feature, not to this one)

- Any membership, dues, invoice, payment, sale, stock, event or ledger table.
  The chart of accounts and ledger arrive in 003.
- Issuing receipts and recording payments (003). `001` provides the numbering and
  rendering primitives, not the receipt document or its rules.
- Phone/SMS one-time-passcode sign-in (deferred; email only in MVP — `OQ-001-02`
  decided).
- Multi-factor authentication, SSO, social login.
- The frontend application shell beyond sign-in, invitation, reset and admin
  screens listed in section 6.
- Public/marketing pages, member self-service, notifications.
- Data import from the club's existing spreadsheets (feature 016).

## 4. Business rules

**Organisation & scope**

- `BR-001-01` — The system supports exactly one currency per organisation. The
  currency becomes immutable once the organisation has issued its first money
  document.
- `BR-001-02` — The organisation timezone determines every calendar boundary
  (membership year, financial period, document-numbering year, report ranges). The
  server timezone is never used for a boundary.
- `BR-001-03` — Every tenant-scoped table carries a non-null organisation reference,
  and every read is filtered by the authenticated user's organisation.
- `BR-001-04` — No user — including an administrator — may read or write another
  organisation's data through any endpoint. Cross-organisation access is a defect,
  not a permission.

**Identity & accounts**

- `BR-001-05` — A person may exist with no account, and an account may exist for a
  person who is not a member (coach, arbiter, volunteer). Membership never implies
  the ability to sign in (Article 14).
- `BR-001-06` — A person holds at most one active account per organisation.
- `BR-001-07` — An account requires a unique email address, compared
  case-insensitively and trimmed.
- `BR-001-08` — Passwords are at least 12 characters, hashed with Argon2id, never
  logged, never transmitted in plaintext, and never generated by an administrator.
- `BR-001-09` — Invitations and password resets are single-use and expire after the
  configured window (default 72 hours). A superseded invitation is invalid.
- `BR-001-10` — Sign-in failures are rate-limited per email and per source address;
  exceeding the limit produces a temporary lockout lasting the configured window.
- `BR-001-11` — Accounts are deactivated, never deleted, so audit history always
  resolves to a real actor.
- `BR-001-12` — A user's effective permissions are the union of the permissions of
  every role they hold. Removing a role removes its permissions immediately; no
  re-login is required and no cached permission outlives the request.

**Audit & history**

- `BR-001-13` — Every create, update, void and role assignment on a registered model
  writes one audit record containing actor, action, entity, entity id, before and
  after values, request id, and a UTC timestamp.
- `BR-001-14` — Audit records are append-only: they cannot be edited or deleted by
  the application, and they are never purged before the retention period elapses.
- `BR-001-15` — Fields tagged as personal data never appear in application logs, at
  any log level, in any environment.

**Money & documents**

- `BR-001-16` — Every money value is an integer count of minor units plus a currency
  code. Any request whose amount exceeds the supported integer range is rejected
  with an explicit error; it is never truncated, rounded or coerced.
- `BR-001-17` — Document numbers are gapless per `(organisation, type, year)`:
  assigned inside the same transaction that writes the document, never reused, never
  renumbered, never skipped. A failed transaction must not consume a number.
- `BR-001-18` — Document numbers reset at the start of each club-local year and are
  rendered as `<TYPE>-<YYYY>-<NNNNNN>`.

**Retry safety**

- `BR-001-19` — A money-mutating request without an idempotency key is rejected.
- `BR-001-20` — Replaying a key with the same request produces the original
  response and no second record; replaying a key with different content is rejected
  as a conflict.
- `BR-001-21` — Idempotency records are retained for at least the configured retry
  window (default 7 days) before expiry.

**Solo operation** (Article 16)

- `BR-001-22` — The default operating model is one person. No foundation rule, workflow
  or approval step may require two distinct account holders. Dual control is an opt-in
  organisation setting that stays off until the club has more than one active account.
- `BR-001-23` — The last active account holding `admin` cannot be deactivated and its
  `admin` role cannot be removed. The attempt is refused with an error naming this rule,
  and the account stays usable.
- `BR-001-24` — A break-glass recovery path exists and is written into the runbook. It
  is audited, it restores access without deleting or rewriting any audit record, and it
  is the only sanctioned way back in when the sole administrator is locked out.

**Documents & rendering**

- `BR-001-25` — A rendered document is stored, immutable and derived only from
  persisted data: re-rendering the same record produces identical content apart from
  the `COPY` marker.
- `BR-001-26` — A reprint of an existing document number never overwrites the original
  artefact; it is stored as a new artefact marked `COPY`, and both remain retrievable
  by document number.
- `BR-001-27` — Rendering never assigns or consumes a document number. Numbering is
  `BR-001-17`'s job and happens only inside the writing transaction.

**Personal data** (Article 8)

- `BR-001-28` — The person record created by this feature holds a name and contact
  points only. **No date of birth, birth year or age band is collected or stored**, by
  this feature or any other MVP feature (`OQ-001-07`). Junior status is an explicit
  classification recorded on a membership or registration, never a value derived from age.

## 5. Data entities touched

`001` creates these. Fields listed are the minimum; `plan.md` defines exact types.

| Entity | Created | Read | Updated | Voided |
|---|---|---|---|---|
| `organization` | yes | yes | yes (audited; currency and financial-year start frozen per `BR-001-01`, `BR-001-02`) | no |
| `organizationSetting` | yes | yes | yes | no |
| `person` (minimal: names, primary email/phone, `org_id` — **no date of birth**) | yes | yes | yes | no |
| `contactPoint` (minimal: one email and one phone per person in this feature) | yes | yes | yes | no |
| `userAccount` | yes | yes | yes (deactivate only) | no |
| `invitation` | yes | yes | yes (consume/expire) | no |
| `passwordResetToken` | yes | yes | yes (consume/expire) | no |
| `role` | yes (seeded) | yes | yes | no |
| `permission` | yes (seeded) | yes | no | no |
| `rolePermission` | yes (seeded) | yes | yes | no |
| `userRole` | yes | yes | yes | no |
| `auditLog` | yes | yes | **never** | no |
| `idempotencyRecord` | yes | yes | yes (expiry) | no |
| `documentSequence` | yes | yes | yes (increment only) | no |
| `documentTemplate` (one rendering template per document type; seeded) | yes (seeded) | yes | yes | no |
| `renderedDocument` (immutable artefact per document number, `COPY` on reprint) | yes | yes | **never** (a reprint is a new row) | no |

`person` is intentionally minimal here: a name and contact points, **and no date of
birth** (`BR-001-28`). Feature 002 owns the full person, household, guardian and
consent model and will extend this table — it must not create a second person table.

## 6. Screens / surfaces

| Surface | Persona | Purpose |
|---|---|---|
| First-run setup | admin | Create the organisation: name, currency, timezone, financial-year start, contact details |
| Sign in | all users | Email + password; shows lockout state |
| Forgot / reset password | all users | Request reset, set new password from a single-use token |
| Accept invitation | invited user | Set name and password from a single-use token |
| Organisation settings | admin | View/edit settings; frozen fields shown as read-only with the reason |
| Users & roles | admin | Invite, deactivate, assign/remove multiple roles per user |
| Audit trail viewer | admin (read-only), treasurer (read-only) | Filter by actor, entity, date range; before/after diff |
| Document render & reprint | admin, treasurer, and any role granted `platform.document.render` | Render a numbered document to PDF from stored data; a reprint carries the `COPY` marker |
| My profile | all users | Own name and contacts only |
| System health | maintainer | Database reachable, migration status, build version |

No dashboard, no navigation shell for domain modules — those arrive with the features
that need them.

## 7. Acceptance criteria

- `AC-001-01` (proves `US-001-01`, `BR-001-02`) — Given a new installation, when the
  admin sets the timezone to `Africa/Harare` and the financial year to start in
  January, then a record created at `2026-12-31 23:40` club time is reported in the
  2026 period even when the server clock is on UTC.
- `AC-001-02` (proves `US-001-04`) — Given an active account, when the user submits
  the correct password, then a session token is issued; when they submit a wrong
  password, then a generic failure is returned that does not reveal whether the email
  exists.
- `AC-001-03` (proves `BR-001-10`) — Given five consecutive failed sign-ins for one
  email within 15 minutes, when a sixth attempt is made with the correct password,
  then it is still refused and the remaining lockout time is reported.
- `AC-001-04` (proves `US-001-02`, `BR-001-09`) — Given an invitation issued on
  2026-12-01, when it is used on 2026-12-04 at 12:00 club time (72 hours later),
  then it is refused as expired and a new invitation must be issued.
- `AC-001-05` (proves `US-001-05`, `BR-001-12`) — Given a user holding both
  `treasurer` and `arbiter`, when they call an endpoint permitted by either role,
  then it succeeds; when the `arbiter` role is removed, when they repeat the same
  call without re-authenticating, then it is refused.
- `AC-001-06` (proves `BR-001-04`) — Given two organisations, when an administrator
  of the first requests a list from any endpoint, then no record belonging to the
  second organisation appears, including by direct id lookup.
- `AC-001-07` (proves `BR-001-03`, `BR-001-04`) — Given the application database
  role, when it attempts `DELETE` on the audit table, then the database refuses.
- `AC-001-08` (proves `US-001-07`, `BR-001-13`) — Given an admin changes a
  membership category's dues from `50.00` to `60.00`, when the audit trail is
  filtered to that entity, then one record shows actor, timestamp and both values.
- `AC-001-09` (proves `US-001-09`) — Given a payment request submitted with
  idempotency key `abc-123`, when the identical request is replayed after a dropped
  response, then the original response is returned and exactly one payment exists.
- `AC-001-10` (proves `BR-001-20`) — Given idempotency key `abc-123` already used for
  a `20.00` receipt, when it is replayed with `25.00`, then the request is rejected
  as a conflict and neither amount is charged twice.
- `AC-001-11` (proves `US-001-10`, `BR-001-17`) — Given the last receipt of 2026 is
  `RCP-2026-000148`, when the treasurer issues the first receipt of 2027, then it is
  `RCP-2027-000001`; when a transaction fails after reserving a number, then the next
  successful document continues the sequence with no gap.
- `AC-001-12` (proves `BR-001-16`) — Given the supported money ceiling is
  `2 147 483 647` minor units (21,474,836.47 in major units, chosen because it is a
  32-bit integer and stays exactly representable in JSON), when an amount of
  `2 147 483 648` is submitted, then it is rejected with an explicit error and no
  record is written. No amount is ever truncated, rounded or coerced.
- `AC-001-13` (proves `US-001-07`, `BR-001-05`, `BR-001-28`) — Given a junior member with
  no email address and no date of birth on file, when the secretary creates the record,
  then it is accepted with a name and one guardian phone number, no date of birth is
  requested or stored, and no login can be issued for them.
- `AC-001-14` (proves `BR-001-11`) — Given an account is deactivated, when an audit
  record naming it is viewed, then the actor still resolves to a named person.
- `AC-001-15` (proves `BR-001-15`) — Given a request that fails while containing an
  email address and phone number, when logs are inspected, then neither value
  appears and the request id does.
- `AC-001-16` (proves `US-001-12`) — Given the runbook, when a maintainer restores
  from a backup onto an empty host, then `pnpm verify:restore` passes and the health
  endpoint reports the expected migration count.
- `AC-001-17` (proves `US-001-13`, `BR-001-22`) — Given a fresh installation, when a
  single account sets up the club, creates a person, renders a numbered document and
  reads the audit trail, then every step completes with no second account and no
  approval request.
- `AC-001-18` (proves `BR-001-23`) — Given exactly one active account holding `admin`,
  when it attempts to deactivate itself or to drop the `admin` role, then both attempts
  are refused with an error naming the last-administrator rule, and the account can
  still sign in.
- `AC-001-19` (proves `BR-001-24`) — Given the sole administrator is locked out by
  `BR-001-10`, when the break-glass procedure in the runbook is executed, then access is
  restored, one audit record describes the recovery, and every earlier audit record is
  still present and unmodified.
- `AC-001-20` (proves `US-001-14`, `BR-001-25`, `BR-001-26`) — Given document
  `RCP-2026-000001` rendered once, when it is rendered again, then the original artefact
  is unchanged, the new artefact is marked `COPY`, and both are retrievable by document
  number.
- `AC-001-21` (proves `BR-001-27`) — Given three document writes that rolled back before
  committing, when the next document is written and rendered, then it takes the next
  number in sequence with no gap, because rendering consumed none.
- `AC-001-22` (proves `BR-001-07`) — Given an account already registered as
  `Treasurer@Club.org`, when an invitation is sent to `treasurer@club.org` (case and
  surrounding whitespace differ), then it is refused as a duplicate email address.
- `AC-001-23` (proves `BR-001-06`) — Given a person already holding an active account,
  when a second account is created for that person in the same organisation, then it is
  refused; after the first is deactivated, a replacement account can be created.

## 8. Reporting & ledger impact

- **No ledger postings.** The chart of accounts and `LedgerService` arrive with 003.
  This feature only supplies the primitives the ledger will use: `Money`, `ClubClock`
  and gapless document numbering (`RCP-`, `SUB-`, `SALE-`, `EXP-` prefixes reserved).
- **Reports:** none. The audit trail viewer is the only read surface.
- **Numbering:** the sequence key is `(organisation, document type, year)`; `001`
  seeds no sequences, it provides the service and the table.
- **Receipting (003 depends on this):** `003` composes a receipt record, takes its
  number from `documentSequence` and renders it through `documentRenderer` using the
  seeded `receipt` template. Every later money feature posts through the same path, so
  no module ever prints its own document.

## 9. Permissions

Convention: `module.entity.action` (Article 6).

**Foundation permission catalogue** (seeded; later features append their own)

| Permission string | Purpose |
|---|---|
| `platform.organisation.read` | View organisation settings |
| `platform.organisation.update` | Change name, timezone, logo, contact details |
| `platform.organisation.finalise` | Freeze currency and financial-year start (one-way) |
| `platform.person.read` | View person records |
| `platform.person.create` | Create a person without an account (juniors, guardians, volunteers) |
| `platform.person.update` | Update a person's names and contact points |
| `platform.user.read` | List users and their roles |
| `platform.user.invite` | Invite a user by email |
| `platform.user.deactivate` | Deactivate an account |
| `platform.role.read` | View roles and their permissions |
| `platform.role.assign` | Assign or remove roles on a user |
| `platform.audit.read` | View the audit trail |
| `platform.sequence.read` | View document sequence state |
| `platform.document.read` | Retrieve a rendered document by number |
| `platform.document.render` | Render a numbered document; a reprint is marked `COPY` |
| `platform.health.read` | View system health |
| `core.profile.update` | Update own name and contacts |

**Role → permission matrix v0.3** (effective permissions are the union of held roles,
`BR-001-12`)

| Role | Foundation permissions |
|---|---|
| `admin` | all `platform.*` |
| `treasurer` | `platform.organisation.read`, `platform.person.read`, `platform.audit.read`, `platform.sequence.read`, `platform.document.read`, `platform.document.render`, `core.profile.update` |
| `secretary` | `platform.organisation.read`, `platform.person.read`, `platform.person.create`, `platform.person.update`, `platform.user.read`, `platform.document.read`, `core.profile.update` |
| `arbiter` | `core.profile.update` |
| `coach` | `core.profile.update` |
| `shop_volunteer` | `core.profile.update` |
| `member` | `core.profile.update` |

Roles are seeded, not user-created in MVP. Domain permissions (`membership.*`,
`retail.*`, `event.*`, `finance.*`) are added by their own features to this matrix.

**v0.3 note.** `platform.person.read/create/update` were added when `plan.md` was written:
`US-001-07` and `AC-001-13` require a secretary to create a person with no account, and no
permission covered it — an endpoint without a permission is a defect under Article 6. A
person is not an account (Article 14), so `platform.user.*` was the wrong home for it.

**Article 16 note.** This matrix describes what one person may *accumulate*, not a
committee of separate people. The club is run by one person, who may hold `admin`
alone and therefore every permission at once: `BR-001-22` keeps dual control off by
default, and `BR-001-23` stops that single account from locking itself out.

## 10. Open questions

- `OQ-001-01` — **Hosting target.** *Status: resolved 2026-12-08 (ADR-006)* — one small VPS
  running Docker Compose (PostgreSQL + backend + frontend + Caddy on a single origin). No
  managed services, no cache layer, no broker. Nightly off-host `pg_dump` with a nightly
  restore drill; recovery objectives RPO 24 hours, RTO one working day. Consequence: rendered
  PDFs live in PostgreSQL so a restore is one operation rather than two that can disagree.
- `OQ-001-02` — **Sign-in method.** *Status: resolved 2026-12-08* — email + password
  only in MVP; phone/SMS one-time passcode deferred. Consequence: juniors are person
  records with guardian contacts and no login (Article 14).
- `OQ-001-03` — **Multiple roles per user.** *Status: resolved 2026-12-08* — supported;
  permissions are the union of held roles.
- `OQ-001-04` — **Organisation scoping.** *Status: resolved 2026-12-08* — `Organization`
  is first-class from migration one, with a row-level-security backstop.
- `OQ-001-05` — **Offline behaviour at the event desk.** *Status: deferred to 010.*
  MVP position: idempotent retries only, no offline-first client. The real question
  for feature 010 is how long the venue connection actually drops mid-round.
- `OQ-001-06` — **Session lifetime and refresh strategy.** *Status: resolved 2026-12-08.*
  Opaque session tokens hashed in PostgreSQL and delivered as an `httpOnly`/`Secure`/
  `SameSite=Lax` cookie on a single origin — no JWT, no refresh-token pair. Idle timeout
  8 hours, absolute 30 days, revoked immediately on sign-out, password change or role
  change, plus "sign out everywhere" for a device a volunteer used at the desk. Permissions
  are re-read on every request, so `BR-001-12` holds without a re-login.
- `OQ-001-07` — **Age without a date of birth.** *Status: resolved 2026-12-08 — excluded
  from MVP scope.* No MVP rule needs a numeric age, so none is stored: not a date of
  birth, not a birth year, not an age band (`BR-001-28`, ADR-005 and ADR-007). Junior status is a
  manual classification recorded on the membership or registration that needs it. Options
  considered and rejected for MVP: (a) an age band captured per season (`u8`…`u18`,
  `adult`); (b) birth year only, with no day or month; (c) a full date of birth held where
  a tournament requires it. The first feature that genuinely needs an age signal (009
  age-limited sections, 010 FIDE age sections) must raise its own narrow question, record
  a matching business rule and acceptance criterion, and store the value **on its own
  record — an entry, never the person** — under ADR-005's existing "narrow, named rule and
  its own ADR" consequence.
- `OQ-001-08` — **Single-operator reality.** *Status: resolved 2026-12-08* — the club is
  currently run by one person. Consequences: dual control is off by default
  (`BR-001-22`); the last administrator cannot be locked out (`BR-001-23`); a break-glass
  recovery procedure belongs in the runbook (`BR-001-24`); and the role matrix describes
  what one person may accumulate (Article 16).

## 11. Glossary additions

| Term | Code identifier | Definition |
|---|---|---|
| Organisation | `organization` | See glossary A — created here. |
| Account holder | `userAccount` | A person who may sign in; distinct from member. |
| Role | `role` | Named permission bundle; several may be held at once. |
| Permission | `permission` | Single allowed action, `module.entity.action`. |
| Invitation | `invitation` | Single-use, expiring token enabling an invited user to set a password. |
| Club clock | `ClubClock` | Sole source of current time and club-local date conversion. |
| Audit log | `auditLog` | Append-only record of every domain write. |
| Idempotency key | `idempotencyKey` | Header making money-mutating requests retry-safe. |
| Document sequence | `documentSequence` | Per `(organisation, type, year)` gapless counter. |
| Document renderer | `documentRenderer` | Numbered document plus template, rendered to a stored artefact. |
| Rendered document | `renderedDocument` | Immutable stored artefact for one document number. |
| Sole operator | `soleOperator` | The one person running the club; may hold every role. |
| Break-glass recovery | `breakGlassRecovery` | Audited out-of-band recovery when the only administrator is locked out. |
| Error envelope | `ApiError` | `{ code, message, details[] }`. |

All of these terms are now present in `docs/glossary.md`: `invitation` was merged on
2026-12-08, and `soleOperator`, `breakGlassRecovery`, `documentRenderer` and
`renderedDocument` were merged in the same review once receipting and single-person
operation were confirmed as requirements.

## 12. Traceability seed

| Story | Rules | Acceptance criteria |
|---|---|---|
| `US-001-01` | `BR-001-01`, `BR-001-02` | `AC-001-01` |
| `US-001-02` | `BR-001-09` | `AC-001-04` |
| `US-001-03` | `BR-001-08`, `BR-001-09` | `AC-001-04` |
| `US-001-04` | `BR-001-08`, `BR-001-10` | `AC-001-02`, `AC-001-03` |
| `US-001-05` | `BR-001-12` | `AC-001-05` |
| `US-001-06` | `BR-001-12` | `AC-001-05` |
| `US-001-07` | `BR-001-05`, `BR-001-28` | `AC-001-13` |
| `US-001-08` | `BR-001-13`, `BR-001-14` | `AC-001-07`, `AC-001-08` |
| `US-001-09` | `BR-001-19`, `BR-001-20`, `BR-001-21` | `AC-001-09`, `AC-001-10` |
| `US-001-10` | `BR-001-17`, `BR-001-18` | `AC-001-11` |
| `US-001-11` | `BR-001-03`, `BR-001-04`, `BR-001-13` | `AC-001-06`, `AC-001-07` |
| `US-001-12` | — | `AC-001-16` |
| `US-001-13` | `BR-001-22`, `BR-001-23`, `BR-001-24` | `AC-001-17`, `AC-001-18`, `AC-001-19` |
| `US-001-14` | `BR-001-25`, `BR-001-26`, `BR-001-27` | `AC-001-20`, `AC-001-21` |
| — (rule-only, no story) | `BR-001-06`, `BR-001-07` | `AC-001-22`, `AC-001-23` |
| — (rule-only, no story) | `BR-001-11`, `BR-001-15`, `BR-001-16` | `AC-001-12`, `AC-001-14`, `AC-001-15` |

---

**Next step.** Approved 2026-12-08 together with `plan.md` — which resolves `OQ-001-01`
(ADR-006) and `OQ-001-06`, names every table, and records ADR-001 (money representation),
ADR-002 (ledger ownership), ADR-003 (tenancy and row-level security) and ADR-006 (hosting
and backup topology) — and `tasks.md` (`T-001-01`–`T-001-45`). ADR-004 (single-operator
defaults, last-administrator protection, break-glass recovery) and ADR-005 (minimal person,
no date of birth) were accepted with the previous review and are referenced, not
re-litigated. Implementation follows `tasks.md` in order; the spec moves to `implemented`
only when its definition of done is met. `OQ-001-07` (age capture) is resolved as excluded
from MVP scope — no age value is stored anywhere (`BR-001-28`, ADR-005) — and `OQ-001-05`
(offline event desk) stays with 010. 002 inherits no open questions from this spec.



