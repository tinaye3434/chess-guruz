# 002 — People & households

| Field | Value |
|---|---|
| Spec ID | 002 |
| Status | draft |
| Phase | MVP |
| Depends on | 001 |
| Related ADRs | ADR-003 tenancy & RLS · ADR-004 single-operator operation · ADR-005 minimal person (no date of birth) · ADR-007 age excluded from MVP |
| Owner | Maintainers |
| Last reviewed | 2026-12-08 |

> **This document describes WHAT and WHY only.** No frameworks, no table names, no
> library choices, no API shapes — those belong in `plan.md`. If you find yourself
> writing a column type here, stop.

---

## 1. Problem & intent

`001` gave us a person record: a name and contact points, existing with or without a
login, holding no date of birth. That is enough to sign someone in. It is not enough to
run a club.

A chess club's hardest record is not the member, it is the **family**. One parent pays
for three children. Two of those children have a phone number that belongs to the parent;
the third has none at all. A grandparent collects on Tuesdays. Someone asked, verbally,
two seasons ago, whether the club may photograph a junior — nobody remembers the answer
and there is no record of it. The same child appears three times in the renewal
spreadsheet under three spellings. A coach needs to ring a parent and must not be handed
every guardian's number in the club to do it.

This feature makes the person record usable: many contact points with a stated primary,
households that group people and name who is billed, guardian links for minors with a
reason attached, consent recorded per purpose with who agreed and when, and duplicate
handling that merges two records without deleting the history of either. It also settles
the one privacy question `001` left open — **age is not captured at all** (ADR-007):
junior status is a flag a secretary sets, not a birthday the system derives from.

Nothing here moves money. It is the substrate that `003` bills against, `004` issues
memberships to, `008` sells to and `009` registers for a tournament.

## 2. Users & stories

- `US-002-01` — As the **sole operator**, I can find any person in seconds from a partial
  name, a phone number or an email address, so that a member at the desk is not made to
  wait while I scroll a list.
- `US-002-02` — As a **secretary**, I can record several phone numbers and email addresses
  for one person and mark which is primary, so that club night calls the number that is
  actually answered.
- `US-002-03` — As a **secretary**, I can add a postal address when a form requires one
  and leave it out otherwise, so that we hold no address we have no use for.
  *Deferred 2026-12-08 (`OQ-002-03` resolved by ADR-008): no MVP rule reads an address, so
  the field is not built. The story keeps its ID and returns with the feature that has the
  form.*
- `US-002-04` — As a **secretary**, I can flag a person as a junior and link one or more
  guardians to them, so that a child's record is complete without ever recording a
  birthday.
- `US-002-05` — As the **sole operator**, I can group a family into a household and name
  the person who pays, so that one invoice covers three children instead of three invoices
  confusing the same parent.
- `US-002-06` — As the **sole operator**, I can record consent per purpose — photography,
  data processing, communications — naming who agreed, when, and for which child, so that
  a question asked verbally in 2024 is still answerable in 2026.
- `US-002-07` — As the **sole operator**, I can list juniors with no guardian on file and
  juniors with no photography consent, so that an event does not become the moment I
  discover the gap.
- `US-002-08` — As the **treasurer**, I can see which household a person belongs to and
  who is billed for it, so that a payment can be attributed to the right family.
- `US-002-09` — As the **sole operator**, I can merge two records that are the same human,
  keeping the history of both, so that a duplicate does not become two memberships in 004
  and two receipts in 008.
- `US-002-10` — As the **sole operator**, I can archive a person who has left the club
  without deleting their record, so that last year's results still name them.
- `US-002-11` — As a **maintainer**, every change to a person, guardian link, household or
  consent lands in the audit trail with the before and after values, so that "who changed
  this" is always answerable (Article 5).
- `US-002-12` — As a **committee member**, I see only the contact details my role permits,
  so that a coach can ring a parent without holding every guardian's number in the club.

## 3. In scope / Out of scope

**In scope**

- The full person record: given, family and preferred name; any number of contact points
  (phone and email — **no postal address in MVP**, ADR-008) with at most one primary per
  type.
- Junior status as a manual flag, and guardian links with a relationship type and a date
  range (`BR-002-08`–`BR-002-13`, ADR-007).
- Households that group people, each naming exactly one billing contact.
- Consent recorded per purpose, per person, with consenting party, date, optional expiry,
  and withdrawal as a new record rather than an edit.
- Duplicate detection by exact email, exact phone and normalised name within a household,
  and an explicit, audited merge that repoints links and archives the loser.
- Archiving and restoring a person; archived records stay readable in history.
- Person search across names, phones and emails, with archived records behind an explicit
  filter.
- Field-level visibility of contact details, so roles that only need a name get a name.

**Out of scope** (be explicit — this list prevents scope creep)

- **Any age value** — date of birth, birth year and age band are all excluded from the
  platform (ADR-007). No field, no import, no "temporary" spreadsheet column.
- Memberships, membership categories and dues — `004`. 002 supplies the person and the
  household; 004 decides what a Junior category costs.
- Receipting, invoices and payment allocation — `003`.
- User accounts, invitations, roles and passwords — `001`. A person is not an account
  (Article 14).
- Sending email or SMS to anyone — `013`. 002 records *whether* we may contact someone;
  it never contacts them.
- Bulk import from the existing spreadsheet — `016`. 002 only fixes the target shape and
  the duplicate rule the import will lean on.
- Self-service profile editing by members — `014`. Here, a permitted volunteer edits.
- Photographs, ID documents, medical notes and emergency-contact instructions. Each needs
  its own retention and access decision (`OQ-002-04`); none is collected by 002.
- Coaching relationships, squad membership and attendance — `017`.
- Financial guardianship, custody arrangements and any legal determination of who may
  consent. 002 records what the club was told, not what a court decided.
- Merging across organisations. A person never moves between organisations (`BR-002-01`).

## 4. Business rules

Rules are numbered `BR-002-NN`, must be **independently testable**, and must not depend on
UI wording. If a rule has a threshold, name the threshold.

**Identity and scope**

- `BR-002-01` — Every person belongs to exactly one organisation. A person record is never
  moved, shared or looked up across organisations.
- `BR-002-02` — A person has a given name and a family name, plus an optional preferred
  name. When a preferred name is present, every surface displays it and the full name stays
  available for official documents.
- `BR-002-03` — A person is reachable: they hold at least one contact point of their own,
  **or** an active guardian link to a person who holds one. A record that can never be
  reached is rejected at save.

**Contact points**

- `BR-002-04` — A person may hold any number of contact points. At most one contact point
  per type (phone, email) may be flagged primary; setting a second primary demotes the
  first.
- `BR-002-05` — Email addresses are unique per organisation, compared case-insensitively.
  Reusing one is refused, and the refusal names the person already holding it.
- `BR-002-06` — Phone numbers are stored in a normalised form (digits with country code)
  alongside the form in which they were entered. Search matches the normalised form, so
  `077 123 4567`, `0771234567` and `+263 77 123 4567` find the same person.
- `BR-002-07` — A postal address is optional and holds only what a form actually requires:
  line 1, line 2, suburb, city, postal code. No address is required to create a person.
  *Deferred 2026-12-08 (`OQ-002-03` resolved by ADR-008): no MVP rule reads an address, and
  five fields do not fit the foundation's `contact_point.value`. When this rule is
  implemented it arrives as structured columns, in the feature that owns the form.*

**Age and junior status** (ADR-007)

- `BR-002-08` — **No age value is stored for any person** — no date of birth, no birth
  year, no age band — in any feature of this platform.
- `BR-002-09` — Junior status is a manual flag on the person, set by someone holding the
  permission. It is never computed, inferred or derived from another field. Clearing the
  flag is a recorded decision, not a silent edit.
- `BR-002-10` — A person flagged as a junior must have at least one active guardian link
  before a membership may be issued to them. 002 exposes the gap; 004 refuses the
  membership.
- `BR-002-11` — A guardian must hold an adult record: a person flagged as a junior cannot
  be the guardian of anyone.

**Guardianship**

- `BR-002-12` — A guardianship link carries a relationship type — parent, grandparent,
  other adult, legal guardian — a start date and an optional end date. Ending a link
  records the end date; it never deletes the link.
- `BR-002-13` — A guardianship link cannot be ended if it would leave a junior with no
  active guardian. The refusal names the junior who would be left without one.

**Households**

- `BR-002-14` — A person belongs to at most one household. A household holds one or more
  persons.
- `BR-002-15` — A household names exactly one billing contact, who must be a current member
  of that household. A household with nobody billed for it is refused at save.
- `BR-002-16` — Removing the billing contact from a household is allowed only when the same
  operation names the replacement. 002 records the household; 003 decides what a bill
  addressed to it looks like.

**Consent**

- `BR-002-17` — Consent is recorded per purpose — photography, data processing,
  communications — and per person. Granting one purpose never implies another, and refusing
  one never withdraws another.
- `BR-002-18` — A consent record states who consented (the person themselves, or a guardian
  on a junior's behalf), the date, the purpose, and, when given by a guardian, which
  guardianship justified it.
- `BR-002-19` — Consent for a junior may be recorded only by an active guardian of that
  junior. Where two guardians give conflicting answers for the same purpose, the more
  restrictive answer governs until one of them withdraws.
- `BR-002-20` — Withdrawing consent creates a new record with its own date. The earlier
  record stays readable. Withdrawal applies to everything done after its date and changes
  nothing before it.
- `BR-002-21` — A consent record may carry an expiry date. Once it has passed, that consent
  counts as not given for any later use, without needing to be withdrawn.

**Duplicates and merging**

- `BR-002-22` — The platform surfaces suspected duplicates when two persons in the same
  organisation share an email address, share a normalised phone number, or share a
  normalised name **and** a household. It never merges on its own.
- `BR-002-23` — Merging requires an explicitly chosen survivor and a written reason. Both
  person identifiers appear in the audit entry, and the archived record keeps a pointer to
  the survivor.
- `BR-002-24` — A merge repoints every link — guardianships, household membership, consent
  records, and later memberships, registrations and payments — to the survivor, then
  archives the other record pointing at the survivor. No history row is deleted and no
  audit entry is rewritten.
- `BR-002-25` — A merge is refused when it would leave a junior with no active guardian, or
  leave a household without exactly one billing contact. The refusal names the specific
  conflict, not a generic failure.

**Archiving**

- `BR-002-26` — A person is archived, never deleted. An archived person cannot be added to
  a new membership, a new household or a new guardianship, and stays fully readable
  wherever their history appears.
- `BR-002-27` — Restoring an archived person is a permitted, audited action. Restoring the
  person does not reopen links that ended before the archiving.

**Finding and seeing**

- `BR-002-28` — Search matches partial given, family and preferred names, normalised phone
  numbers and email addresses, case-insensitively. Archived persons are excluded unless a
  filter asks for them explicitly.
- `BR-002-29` — Contact details are visible only to roles whose permissions grant it. Name,
  junior flag, household and consent state are visible wherever the person is visible, so a
  coach can see that a photograph needs a guardian's yes without seeing the guardian's
  number.
- `BR-002-30` — Every write to a person, contact point, guardianship, household or consent
  is audited with actor, timestamp and before/after values, inheriting `BR-001-13`.

## 5. Data entities touched

Glossary names, not table names.

| Entity | Created | Read | Updated | Voided |
|---|---|---|---|---|
| `person` | no — `001` creates it | yes | yes — names, preferred name, `isJunior`, archived state | never deleted; archived (`BR-002-26`) |
| `contactPoint` | yes | yes | yes — value, primary flag | retired with a date, never removed |
| `household` | yes | yes | yes — name, billing contact | never deleted |
| `guardianship` | yes | yes | yes — ended with a date | never deleted |
| `consent` | yes | yes | no — withdrawal is a new record (`BR-002-20`) | never deleted |
| `auditLog` | written via `001` | yes | no | no |
| `membership`, `membershipPeriod`, `payment` | no — `003`/`004` own them | no | no | — |

**Note.** Nothing in 002 deletes a row. Ending a link, retiring a contact point, withdrawing
consent and archiving a person are all recorded states, never removals — a person's history
must survive every one of them (Article 5). `BR-002-24` obliges the merge operation to
repoint `membership`, `membershipPeriod` and `payment` as soon as those features exist, so
the person page must not assume it owns the only reference to a person.

## 6. Screens / surfaces

| Surface | Persona | Purpose |
|---|---|---|
| People list & search | sole operator, secretary, treasurer (read only) | Find a person from a partial name, phone or email; reveal archived persons on request |
| Person detail | any role holding `platform.person.read`, field-filtered by `BR-002-29` | One page: identity, contact points, junior flag, household, guardians, consent history, audit history |
| Person create/edit form | secretary, admin | Names, any number of contact points with primary flags, optional address, junior flag |
| Guardian panel | secretary, admin | Add and end guardian links with relationship type and dates; shows the junior's guardian gap |
| Household page | secretary, treasurer, admin | Members of the household, the billing contact, and (once 003/004 exist) what is owed and paid |
| Duplicate review | admin | Two records side by side, choose the survivor, state a reason, merge; shows exactly which links will move |
| Consent panel | secretary, admin | Record a yes or no per purpose with who agreed and when, set an expiry, withdraw |
| Junior gaps report | sole operator, secretary | Juniors with no active guardian, and juniors with no photography consent, before an event |

## 7. Acceptance criteria

Every story has at least one criterion. `AC-002-NN` references the story or rule it proves.
Real names, real dates.

- `AC-002-01` (proves `US-002-01`, `BR-002-28`) — Given Tendai Moyo and Rudo Moyo are
  recorded, when the operator types `moy`, then both appear; when they type `077 123 4567`,
  then Tendai Moyo appears; when they type `MOYO` in capitals, then the same two appear.
- `AC-002-02` (proves `US-002-02`, `BR-002-04`) — Given Rudo Moyo holds `077 123 4567`
  (primary) and `071 555 0102`, when the secretary marks `071 555 0102` primary, then
  `077 123 4567` is no longer primary and exactly one primary phone remains.
- `AC-002-03` (proves `BR-002-05`) — Given Tendai Moyo holds `tendai@example.com`, when the
  secretary saves a new person with `Tendai@Example.com`, then the save is refused and the
  message names Tendai Moyo as the existing holder.
- `AC-002-04` (proves `BR-002-06`) — Given Tendai Moyo's number is stored once, when the
  operator searches `0771234567`, `077 123 4567` and `+263 77 123 4567`, then all three
  return Tendai Moyo and no duplicate record is created.
- `AC-002-05` (proves `BR-002-03`) — Given a new person with no contact point, when the
  secretary saves with no guardian link, then the save is refused; when the same save adds a
  guardian link to Tendai Moyo, who holds a phone number, then it succeeds.
- `AC-002-06` (proves `US-002-03`, `BR-002-07`) — Given the person form, when the secretary
  saves Rudo Moyo with names and a phone number and no address, then the person is saved and
  no address is required.
- `AC-002-07` (proves `US-002-04`, `BR-002-09`, `BR-002-12`) — Given Tendai Moyo exists, when
  the secretary flags Rudo Moyo as a junior and links Tendai as `parent` from `2026-03-04`,
  then Rudo shows as a junior with one active guardian and that link shows type and start
  date.
- `AC-002-08` (proves `BR-002-08`, ADR-007) — Given every surface and every import path that
  can create or edit a person, when they are inspected for a date of birth, birth year or
  age band field, then none exists, and an attempt to submit one is rejected rather than
  silently dropped.
- `AC-002-09` (proves `US-002-07`, `BR-002-10`) — Given Rudo Moyo is a junior with no active
  guardian, when the gaps report is run on `2026-12-08`, then Rudo appears under "no
  guardian", and 004's attempt to issue a membership on the same day is refused naming the
  missing guardian.
- `AC-002-10` (proves `BR-002-11`) — Given Rudo Moyo is flagged as a junior, when the
  secretary tries to add Rudo as the guardian of Chipo Moyo, then the save is refused because
  a junior cannot be a guardian.
- `AC-002-11` (proves `BR-002-13`) — Given Rudo Moyo's only guardian link is Tendai Moyo,
  when the secretary ends that link, then the change is refused and the message names Rudo
  Moyo as the junior who would be left without a guardian.
- `AC-002-12` (proves `BR-002-12`) — Given Rudo Moyo has a guardianship from Tendai Moyo
  starting `2026-03-04`, when that link is ended on `2027-01-15`, then the link still appears
  on Rudo's record with both dates and is marked ended.
- `AC-002-13` (proves `US-002-05`, `BR-002-14`, `BR-002-15`) — Given the Moyo household
  holding Tendai, Rudo and Chipo, when the household is saved with Tendai as billing contact,
  then one household shows three persons and one payer.
- `AC-002-14` (proves `BR-002-15`) — Given a household with three persons and no billing
  contact, when it is saved, then the save is refused.
- `AC-002-15` (proves `BR-002-16`) — Given the Moyo household is billed to Tendai, when the
  secretary removes Tendai from the household without naming a replacement, then the change
  is refused; when the same change names Rudo's other guardian as the new billing contact,
  then it succeeds and the household still has exactly one billing contact.

- `AC-002-16` (proves `BR-002-17`) — Given Rudo Moyo's guardian agrees to photography on
  `2026-12-08`, when the consent panel is read, then photography is granted and communications
  is still "not recorded"; refusing data processing afterwards leaves photography untouched.
- `AC-002-17` (proves `US-002-06`, `BR-002-18`) — Given Tendai Moyo is Rudo's parent, when the
  secretary records a photography yes for Rudo on `2026-12-08`, then the record shows Tendai as
  the consenting party, the guardianship that justified it, the purpose and the date.
- `AC-002-18` (proves `BR-002-19`) — Given Daniel van Wyk is not Rudo Moyo's guardian, when the
  secretary tries to record consent for Rudo on Daniel's behalf, then the save is refused; and
  given two guardians answer differently for photography, then the refusal governs until one
  withdraws.
- `AC-002-19` (proves `BR-002-20`) — Given photography was granted on `2026-12-08`, when the
  guardian withdraws it on `2027-02-10`, then a second record exists dated `2027-02-10`, the
  `2026-12-08` record is still readable, and photographs taken in January 2027 are still listed
  as taken under a then-valid consent.
- `AC-002-20` (proves `BR-002-21`) — Given communications consent was recorded on `2026-12-08`
  with an expiry of `2027-12-08`, when a message is prepared in `003`-independent terms on
  `2027-12-09`, then that consent counts as not given.
- `AC-002-21` (proves `BR-002-22`) — Given `Thabo Ncube` and `Thabo K Ncube` share the phone
  `071 555 0102`, when the duplicate review is opened, then the pair is listed as suspected
  duplicates and neither record has changed.
- `AC-002-22` (proves `US-002-09`, `BR-002-23`, `BR-002-24`) — Given the duplicate pair, when the
  admin merges `Thabo K Ncube` into `Thabo Ncube` with the reason "same person, two spellings",
  then the survivor holds the guardianships, household and consent records of both, the other
  record is archived pointing at the survivor, and the audit entry names both identifiers and
  the reason.
- `AC-002-23` (proves `BR-002-25`) — Given `Chipo Moyo` exists twice in the same household and
  only one copy carries her guardian link, when the admin merges in the direction that would
  drop that link, then the merge is refused and the message names Chipo Moyo.
- `AC-002-24` (proves `US-002-10`, `BR-002-26`, `BR-002-27`, `BR-002-28`) — Given Daniel van Wyk
  leaves on `2026-11-30`, when he is archived, then he no longer appears in a default search but
  does with the archived filter, cannot be added to a new household, and still shows in past
  activity; when he is restored on `2027-01-15`, then the restore is audited and his
  guardianship ended in 2025 stays ended.
- `AC-002-25` (proves `US-002-12`, `BR-002-29`) — Given Daniel van Wyk holds the `coach` role and
  Farai Chikafu holds `treasurer`, when both open Rudo Moyo's record, then Daniel sees that
  photography consent is missing but not Tendai's phone number, and Farai sees the number.
- `AC-002-26` (proves `US-002-11`, `BR-002-30`) — Given the secretary corrects Rudo Moyo's family
  name from `Moyo` to `Moyos` on `2026-12-08`, then the audit entry names the actor, the
  timestamp in club time, the field and both the old and the new value.
- `AC-002-27` (proves `US-002-07`) — Given Rudo and Chipo are juniors, Rudo has a guardian and
  photography consent, and Chipo has neither, when the gaps report runs on `2026-12-08`, then it
  lists Chipo under "no guardian" and under "no photography consent", and does not list Rudo.
- `AC-002-28` (proves `US-002-08`) — Given the Moyo household is billed to Tendai, when the
  treasurer opens Rudo Moyo, then the household and its billing contact are shown with a link
  that reaches the same household from any of the three members.
- `AC-002-29` (proves `BR-002-01`) — Given two organisations each hold a person named Tendai Moyo,
  when an operator signed into the first searches `moy`, then only the first organisation's
  persons appear, and no action offers to move a person between organisations.
- `AC-002-30` (proves `BR-002-02`) — Given Rudo Moyo has the preferred name `Rudi`, when the
  people list, the household page and any rendered document show her, then `Rudi` is displayed
  and the full name `Rudo Moyo` remains retrievable for official documents.

## 8. Reporting & ledger impact

- **None — this feature does not move money.** It posts no journal, allocates no payment and
  produces no numbered document (`SUB-`, `RCP-`, `SALE-`, `EXP-`).
- Reports created: two read-only lists, not ledger artefacts —
  - **Junior gaps** (`US-002-07`): juniors with no active guardian, and juniors with no
    photography consent, as at a chosen date in club time.
  - **Consent register**: for a person or a household, which purposes were granted, refused
    or withdrawn, by whom and when.
- Reports changed: none. `001`'s audit views gain person, guardian, household and consent
  entries automatically, because 002 writes through the same auditing path.
- Documents numbered: none. A receipt for a family's dues is `003`'s document, and a
  membership card is `004`'s; both reach the person through this record.
- **Downstream contracts this feature fixes for others:**
  - `003` bills a person; when a household is billed, the payer is that household's billing
    contact, and a payment is attributed to a person, never to a household directly
    (`OQ-002-01`).
  - `004` issues a membership to a person and may reference a household for a family
    membership; it must refuse a junior with no active guardian (`BR-002-10`).
  - `008`, `009` and `010` sell to and register persons; `BR-002-24` makes the merge
    operation repoint their records, so each of them must reference a person by identifier
    and never copy a name as its only link.

## 9. Permissions

Convention: `module.entity.action` (Article 6). This feature **appends eight permissions** to
the foundation catalogue seeded in `001` §9; 002's `plan.md` must bump that matrix to v0.4 so
the catalogue and the matrix never disagree.

| Permission string | Roles granted by default |
|---|---|
| `platform.person.contact.read` | `admin`, `secretary`, `treasurer` — **not** `coach`, `arbiter`, `shop_volunteer`, `member` (`BR-002-29`) |
| `platform.person.archive` | `admin`, `secretary` |
| `platform.person.restore` | `admin`, `secretary` |
| `platform.person.merge` | `admin` only — the single destructive-shaped action in `002` |
| `platform.guardianship.manage` | `admin`, `secretary` |
| `platform.household.manage` | `admin`, `secretary`, `treasurer` |
| `platform.consent.record` | `admin`, `secretary` |
| `platform.consent.withdraw` | `admin`, `secretary` |

**Article 16 note.** `platform.person.merge` is `admin`-only, but `admin` is the account the
sole operator holds, so no second person is required to merge two records — Article 16
forbids inventing one. Pressure to split "who may merge" from "who may edit" is refused:
the safeguard is the written reason and the audit entry (`BR-002-23`), not a second pair of
eyes the club does not have.

## 10. Open questions

- `OQ-002-01` — **Is the household the billing party, or only a grouping?** — *status: open,
  recommendation recorded, decided in 003.* Recommendation: the household is a **grouping**
  for MVP, and every invoice and payment names a person (the household's billing contact), so
  a family membership is one invoice with three membership periods behind it. Making the
  household itself a debtor would put an entity between money and a human, and Article 3
  wants every movement traced to a party we can name.
- `OQ-002-02` — **How long is a consent record kept after the person leaves?** — *status: open,
  needs a retention decision.* A conservative answer: as long as any record the consent
  covered still exists (a photograph, a season's results), and no longer. This needs a
  written schedule, not a code choice; noted for `013` where communications and retention
  actually bite.
- `OQ-002-03` — **Do we collect postal addresses at all in MVP?** — *status: resolved
  2026-12-08 — excluded, ADR-008.* No MVP rule reads an address, so none is stored: the
  foundation's `contact_point` carries `email` and `phone` only, and `US-002-03` /
  `BR-002-07` are deferred rather than deleted. Five address fields could not fit the
  single `value` column anyway, and the foundation's migration `0001` is written before
  this spec is approved — so the decision belongs there, where the table is. Reintroduction
  is cheap and structured: `ALTER TYPE contact_point_type ADD VALUE 'postal'` plus the
  columns, in whatever feature has a form that needs them.
- `OQ-002-04` — **Medical notes, allergies and emergency instructions for juniors** — *status:
  open, out of scope, needs its own feature.* A club night genuinely needs "who do I ring,
  and what must I know about this child". That data is more sensitive than anything 002
  holds, needs a retention and access decision of its own, and must not be smuggled into a
  person note field.
- `OQ-002-05` — **How near is a near-duplicate?** — *status: resolved for MVP.* Exact email,
  exact normalised phone, or same normalised name within the same household (`BR-002-22`).
  No fuzzy scoring: it invites silent bad merges, and the import in `016` will produce enough
  exact hits to test the rule.
- `OQ-002-06` — **Does withdrawing consent require anything to be recalled?** — *status:
  resolved.* No. Withdrawal is prospective from its own date (`BR-002-20`); what already
  happened stays recorded, which is both honest and the only version auditable later.
- `OQ-002-07` — **Should a coach see guardian phone numbers for their own squad?** — *status:
  open, deferred to 017.* MVP answer: no contact details for `coach` (`BR-002-29`). When
  squads exist, a coach who needs to ring a parent should get a squad-limited view rather
  than the whole club's contact data, and that needs its own permission.

**Inherited and closed.** `OQ-001-07` (how to capture age) arrives here resolved as *excluded
from scope* by `ADR-007`; 002 stores no age value and adds none (`BR-002-08`).

## 11. Glossary additions

Six new identifiers plus two refined definitions (`guardianship`, `isJunior`); the existing
`consent` entry also gains the withdrawal-and-expiry wording described below. All of these
are merged into `docs/glossary.md` **before** this spec is marked approved (Article 11) — not
before, because a glossary describing an unapproved feature would be a second source of truth.

| Term | Code identifier | Definition |
|---|---|---|
| Guardianship | `guardianship` | The link between an adult person and a junior person the club accepts as responsible for them: a relationship type (parent, grandparent, other adult, legal guardian), a start date and an optional end date. Ended links are kept; they are never deleted. |
| Billing contact | `billingContact` | The one person in a household who receives that household's invoices. Must be a current member of the household. A household always has exactly one. |
| Consent purpose | `consentPurpose` | One of `photography`, `dataProcessing`, `communications`. Each is granted, refused, expired or withdrawn independently of the others, for one person. |
| Consent record | `consentRecord` | One dated statement of permission for one person and one purpose, naming who gave it (the person, or a guardian justified by a guardianship), with an optional expiry. Withdrawal is a new record, never an edit. |
| Duplicate candidate | `duplicateCandidate` | A pair of persons the platform suspects are one human, surfaced for review because they share an email, a normalised phone number, or a normalised name inside a household. Never merged automatically. |
| Merge survivor | `personMergeSurvivor` | The person record a merge keeps. The other record is archived pointing at it, and every link is repointed, so history names one human rather than two. |
| Archived person | `archivedPerson` | A person who has left the club: excluded from new memberships, households and guardianships, and fully readable wherever their history appears. Archived, never deleted. |
| Junior (refined) | `isJunior` | *Refined for this feature:* the flag lives on the person, is set by hand, and is the only age-like concept the platform holds. No date of birth, birth year or age band exists anywhere (ADR-007). |

## 12. Traceability seed

`tasks.md` for this feature must cite every story, rule and criterion below; a task that
cites none of them is not a task, it is a wish.

| Story | Rules | Criteria |
|---|---|---|
| `US-002-01` | `BR-002-28` | `AC-002-01` |
| `US-002-02` | `BR-002-04`, `BR-002-06` | `AC-002-02`, `AC-002-04` |
| `US-002-03` | `BR-002-07` | `AC-002-06` |
| `US-002-04` | `BR-002-09`, `BR-002-12` | `AC-002-07`, `AC-002-12` |
| `US-002-05` | `BR-002-14`, `BR-002-15` | `AC-002-13`, `AC-002-14` |
| `US-002-06` | `BR-002-17`, `BR-002-18` | `AC-002-16`, `AC-002-17` |
| `US-002-07` | `BR-002-10` | `AC-002-09`, `AC-002-27` |
| `US-002-08` | `BR-002-15` | `AC-002-28` |
| `US-002-09` | `BR-002-23`, `BR-002-24` | `AC-002-22` |
| `US-002-10` | `BR-002-26`, `BR-002-27` | `AC-002-24` |
| `US-002-11` | `BR-002-30` | `AC-002-26` |
| `US-002-12` | `BR-002-29` | `AC-002-25` |
| — (rule-only, no story) | `BR-002-01` | `AC-002-29` |
| — (rule-only, no story) | `BR-002-02` | `AC-002-30` |
| — (rule-only, no story) | `BR-002-03` | `AC-002-05` |
| — (rule-only, no story) | `BR-002-05` | `AC-002-03` |
| — (rule-only, no story) | `BR-002-08`, `BR-002-11` | `AC-002-08`, `AC-002-10` |
| — (rule-only, no story) | `BR-002-13` | `AC-002-11` |
| — (rule-only, no story) | `BR-002-16` | `AC-002-15` |
| — (rule-only, no story) | `BR-002-19`, `BR-002-20`, `BR-002-21` | `AC-002-18`, `AC-002-19`, `AC-002-20` |
| — (rule-only, no story) | `BR-002-22` | `AC-002-21` |
| — (rule-only, no story) | `BR-002-25` | `AC-002-23` |

---

## Review checklist

- [ ] Every story has an acceptance criterion. — 12 stories, 30 criteria, each story cited.
- [ ] Every business rule is testable and has a stable ID. — 30 rules, all cited in §12.
- [ ] Out-of-scope list is non-empty (if empty, rethink the boundary). — 11 bullets.
- [ ] No technology, schema, or API detail appears in this document. — No table, framework or
      endpoint named; permissions are domain vocabulary (Article 6), not transport.
- [ ] Glossary additions listed. — §11, merged at approval, not before.
- [ ] Open questions logged, none silently ignored. — 7 logged; 2 resolved in place, 5 open
      with an owner (`003`, `013`, `017`, and review).
- [ ] No rule requires two distinct account holders unless the organisation opts in
      (Article 16). — Merging is `admin`-only and audited, not dual-controlled.
- [ ] Personal data is held to the minimum — no date of birth unless a rule needs it, and no
      field whose purpose and retention are unstated (Article 8). — No age value at all
      (ADR-007); address optional pending `OQ-002-03`; consent records carry a purpose and an
      optional expiry; retention of consent is `OQ-002-02`.

---

**Next step.** This is a **draft**. Before it can be approved: the club resolves `OQ-002-01`
(household as grouping or as debtor) and `OQ-002-03` (address or no address), and accepts or
rejects the `admin`-only merge action in §9. On approval, §11's terms are merged into
`docs/glossary.md` in the same commit, `specs/README.md` moves 002 from *planned* to
*approved*, and only then may `plan.md` be written — which must resolve or defer every
remaining open question, bump the permission matrix in `001` §9 to v0.4, and fix where the
household sits between a person and an invoice before `003` depends on it.
