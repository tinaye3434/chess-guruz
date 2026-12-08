# Chess Guruz — Glossary & Ubiquitous Language

| Field | Value |
|---|---|
| Version | 0.1 |
| Updated | 2026-12-08 |
| Owned by | Whole team — additions come from spec section 11 |

Every code identifier, database model, API field and UI label must use a term from
this document (constitution Article 11). If a concept has no term here, add the term
**before** writing the code.

**Code identifier** column gives the exact spelling to use in Prisma models, TypeScript
types and API payloads (camelCase in code, snake_case in the database).

---

## A. Organisation & governance

| Term | Code identifier | Definition |
|---|---|---|
| Organisation | `organization` | The club itself. The tenant boundary — all data belongs to exactly one organisation (Article 15). Holds name, currency, timezone, financial-year start, logo. |
| Branch | `branch` | A second physical venue under the same organisation. **Not modelled in MVP**; reserved so organisation scoping is not wasted. |
| Committee | `committee` | The elected body running the club. A governance notion, not a permission. |
| Role | `role` | A named bundle of permissions (e.g. `treasurer`). A person may hold several at once; their permissions are the union of all held roles. |
| Permission | `permission` | A single allowed action, written `module.entity.action` (e.g. `membership.subscription.create`). |
| Financial year | `financialYear` | The club's accounting period. Start month configured per organisation. |
| Period lock | `periodLock` | A closed financial period that refuses new postings; only the treasurer may close or reopen, and reopening is audited. |
| Account holder | `userAccount` | A person who may sign in. Distinct from **Member** (Article 14). Requires a unique email address. |
| Invitation | `invitation` | A single-use, expiring token that lets an invited person set their own password. Superseded invitations are invalid; passwords are never sent by message. |
| Sole operator | `soleOperator` | The single person currently running the club. May hold every role at once; the system must be fully operable by them, with no second signature and no second login (Article 16). |
| Break-glass recovery | `breakGlassRecovery` | The documented, audited out-of-band procedure (offline recovery code plus runbook command) that restores access when the only administrator is locked out. It never deletes or rewrites audit history. |

## B. People & identity

| Term | Code identifier | Definition |
|---|---|---|
| Person | `person` | A human the club has a record of: name plus contact points. **The minimal record holds no date of birth** (Article 8). Exists with or without a login (Article 14). The single source of identity for members, guardians, coaches and volunteers. |
| Member | `member` | A person holding a current or past Membership with the club. **Not** a synonym for account holder. |
| Guardian | `guardian` | An adult responsible for a junior member. Modelled as a `guardianship` link between two persons, not a text field. |
| Junior | `isJunior` | A person the club treats as below its adult-age threshold. Always a **manual classification** on the membership or registration that needs it, never derived from a stored age and never derived from a date of birth. No age value of any kind is stored in MVP (`OQ-001-07` resolved 2026-12-08, ADR-005). |
| Household | `household` | A billing grouping of persons, usually a family, used for family memberships and shared contacts. A household may hold at most one family membership. |
| Contact point | `contactPoint` | A single phone number or email address belonging to a person, with a type and a primary flag. Multiple per person. **No postal address is stored in MVP** (`OQ-002-03` resolved 2026-12-08, ADR-008). |
| Consent | `consent` | Recorded permission for a specific purpose (photography, data processing, communications), with who consented, when, and for which person — including a guardian consenting for a junior. |
| Member number | `memberNumber` | Human-readable identifier for a member, unique **per organisation**, assigned on first membership. Never reused. |

## C. Membership

| Term | Code identifier | Definition |
|---|---|---|
| Membership category | `membershipCategory` | A named kind of membership (Junior, Senior, Family, Student, Honorary, Life) carrying the fee, the billing cycle, and the privileges it grants. |
| Membership | `membership` | The ongoing relationship between a person (or household) and the club, from joining to resignation. Holds the member number. |
| Membership period | `membershipPeriod` | One billed cycle of a membership — normally a calendar year. Dues are charged per period, not per membership. |
| Dues | `dues` | The amount owed for a membership period. **The only correct term for membership money**; "subscription fee" and "subscription" are avoided in code. |
| Subscription | `subscription` | The act/state of being subscribed for a period. Avoid using it to mean the money — that is `dues`. |
| Proration | `proration` | The rule-based reduction of dues when a person joins part-way through a period. The policy is defined per category and computed in club time (Article 13). |
| Grace period | `gracePeriod` | A configured number of days after a period's due date during which a member keeps full privileges despite unpaid dues. |
| Arrears | `arrears` | Dues (or any charge) that are past the due date and unpaid. Measured per member and per charge, never as a single free-text note. |
| Ageing bucket | `ageingBucket` | The classification of an unpaid charge by how long it is overdue (e.g. current, 1–30, 31–60, 61–90, 90+ days). |
| Renewal | `renewal` | The act of opening the next membership period and raising its dues. |
| Reinstatement | `reinstatement` | Returning a lapsed member to active status, with the rule deciding whether back dues are owed. |
| Suspension | `suspension` | A temporary removal of privileges (usually for unpaid dues past grace, or disciplinary). Distinct from **Lapsed**. |
| Member status | `memberStatus` | Derived lifecycle state: `applicant`, `active`, `lapsed`, `suspended`, `resigned`, `deceased`, `honorary`. |

## D. Money & finance

| Term | Code identifier | Definition |
|---|---|---|
| Money | `Money` | A value object pairing an integer amount in minor units with a currency code. The only legal way to represent an amount (Article 2). |
| Minor units | `amountMinor` | The smallest indivisible unit of a currency (cents). All stored amounts are integers of these. |
| Currency | `currency` | ISO-4217 code (`USD`, `EUR`, `ZWL`, …). One per organisation in MVP; stored on every money row so multi-currency is later a policy, not a migration. |
| Chart of accounts | `chartOfAccount` | The fixed list of accounts the club reports against (income, expenditure, asset, liability). Seeded, not user-invented during MVP. |
| Account | `ledgerAccount` | One line of the chart of accounts, with a type and a code. |
| Journal entry | `journalEntry` | A balanced set of journal lines recording one financial event, with a date, description, source module and document number. |
| Journal line | `journalLine` | One debit or credit against one account inside a journal entry. Lines of an entry must balance to zero. |
| Ledger | `ledger` | The append-only collection of all journal entries. The single source of financial truth (Article 3). |
| Cashbook | `cashbook` | The treasurer-facing view of receipts and payments in date order, per payment method. A *view* of the ledger, not a separate store. |
| Receipt | `receipt` | A numbered document acknowledging money received from a payer. Always numbered from `documentSequence` and rendered by `documentRenderer`, never typed by hand. |
| Receipting | `receipting` | The capability to issue a numbered receipt for **any** money received — dues, entry fees, counter sales, donations — from one numbering and rendering mechanism, reprintable on demand. |
| Payment | `payment` | A recorded transfer of money in either direction, with method, date, amount, reference and the document it settles. |
| Payment method | `paymentMethod` | How money moved: cash, bank transfer, mobile money, card, cheque. Seeded per organisation. |
| Till session | `tillSession` | A period of counter selling with an opening float, a closing count and an expected-versus-actual reconciliation. |
| Petty cash float | `pettyCashFloat` | A small cash holding for minor expenses, tracked with the same rigour as a bank account. |
| Expense / expenditure | `expense` | Money paid out by the club, categorised against an expenditure account, needing approval above a configured threshold. |
| Approval threshold | `approvalThreshold` | The amount above which an expense requires a second person's approval (Article 6 governance rule). **Off by default**: one operator means there is no second person to ask (Article 16). The control switches on only when the organisation has more than one account holder. |
| Debtor | `debtor` | A person or organisation owing the club money (unpaid dues, unpaid entry fees, invoiced sponsor). |
| Creditor | `creditor` | A person or organisation the club owes money to (supplier, venue, arbiter). |
| Invoice | `invoice` | A numbered demand for payment issued to a debtor. |
| Credit note | `creditNote` | A numbered document reducing what a debtor owes, with a reason. |
| Void | `voidedAt` | The append-only cancellation of a financial or stock record, with `voidedBy` and `voidReason` (Article 4). Records are never deleted. |
| Reversal | `reversal` | A new entry that exactly offsets a previous one, used when the original cannot be voided (e.g. already reconciled). |
| Document number | `documentNumber` | Human-readable, gapless number for a money document: `<TYPE>-<YYYY>-<NNNNNN>`, unique per `(organisation, type, year)`. |
| Statement | `financialStatement` | A report of income and expenditure for a period — the treasurer's periodic output. |
| Reconciliation | `reconciliation` | The process of proving a system total equals a physical or bank total. Must always be able to net to zero. |

## E. Retail & inventory

| Term | Code identifier | Definition |
|---|---|---|
| Product | `product` | A sellable item (chess set, board, clock, shirt, book). |
| Variant | `productVariant` | A specific sellable form of a product (size, colour) with its own SKU and its own stock. A product with no variants still has one implicit variant. |
| SKU | `sku` | Stock-keeping unit code, unique per organisation. |
| Sale stock | `saleStock` | Items bought to be resold. Tracked as inventory with cost and value. |
| Club asset | `clubAsset` | Equipment the club owns and uses (club-night sets, clocks, boards, demo board). **Never** counted as sale stock; depreciated or simply tracked for condition, never sold as a product. |
| Price list | `priceList` | The set of prices effective for a period, with a public price and a member price. |
| Member price | `memberPrice` | The price offered to members in good standing; falls back to public price when no member price exists. |
| Counter sale | `counterSale` | A sale made in person at the club, usually in cash or mobile money, recorded in a till session. |
| Sale line | `saleLine` | One product variant, quantity and unit price within a sale. |
| Discount | `discount` | A reason-coded reduction on a sale or line (member, promotion, goodwill). Never an arbitrary price edit. |
| Refund | `refund` | Money returned to a buyer, with the original sale line referenced and stock optionally returned. |
| Supplier | `supplier` | An organisation the club buys sale stock from. |
| Purchase order | `purchaseOrder` | A numbered commitment to buy from a supplier, with expected lines and quantities. |
| Goods received note | `goodsReceipt` | The record of stock actually arriving against a purchase order; drives stock increases and the creditor balance. |
| Stock movement | `stockMovement` | An append-only record of stock changing: receipt, sale, adjustment, count correction, write-off. Stock levels are derived from movements, never edited directly. |
| Stock take | `stockTake` | A physical count session producing variances against expected quantities. |
| Weighted average cost | `weightedAverageCost` | The valuation method used for sale stock: average cost of units on hand, recalculated on each receipt. |
| Low stock threshold | `reorderLevel` | The level at which a variant is flagged for reordering. |
| Stock on hand | `stockOnHand` | The quantity of a variant currently available, **derived** from `stockMovement` rows. Never an editable number on the product. |
| Consignment | `consignment` | Stock held for a third party who is paid only when it sells. **Not in MVP**; reserved. |

## F. Events & competition

| Term | Code identifier | Definition |
|---|---|---|
| Event | `event` | Anything the club schedules that people attend or enter: tournament, club night, league match, training session, camp, social. |
| Event type | `eventType` | The classification deciding which behaviour applies (tournament needs sections, pairings and results; club night needs only attendance). |
| Session | `eventSession` | One occurrence of an event — a single evening, a single day, or round one of a multi-week event. |
| Section | `eventSection` | A sub-competition within a tournament (Open, Under 12, Under 1600) with its own entries, pairings, standings and prizes. |
| Venue | `venue` | A place where events happen, with an address and, for later event P&L, a hire cost. |
| Entry fee | `entryFee` | What a player pays to take part in an event or section. **Never** called a "fee" alone, and never confused with dues. |
| Registration | `registration` | One person's entry into an event or section, with its own payment and status. |
| Registration status | `registrationStatus` | `reserved`, `awaitingPayment`, `confirmed`, `waitlisted`, `withdrawn`, `noShow`, `voided`. |
| Walk-in | `walkIn` | A registration created at the venue on the day, often by a volunteer on a phone with poor connectivity (Article 7). |
| Waitlist | `waitlist` | Ordered queue of registrations beyond capacity, promoted automatically when a place frees up. |
| Withdrawal | `withdrawal` | A player leaving an event before it starts, with the refund rule that applies. |
| No-show | `noShow` | A registered player who did not appear; may still owe the entry fee depending on policy. |
| Round | `round` | One playing round of a tournament, with its own pairings and deadline. |
| Pairing | `pairing` | Two players (or a player and a bye) scheduled to play in a round. |
| Bye | `bye` | A round a player does not play, possibly scoring points — `fullPointBye`, `halfPointBye`, `zeroPointBye`, `requestedBye`. |
| Result | `result` | The outcome of a pairing: white win, black win, draw, forfeit, default. |
| Standings | `standings` | The ordered ranking of players in a section. |
| Tie-break | `tieBreak` | A rule separating players on equal score (Buchholz, Sonneborn-Berger, direct encounter). Its exact definition must be stated, not assumed. |
| Arbiter | `arbiter` | The official responsible for running a tournament; may be paid or volunteer. |
| Prize fund | `prizeFund` | The total money allocated to prizes, normally derived from entry fees collected. |
| Payout list | `payoutList` | The list of prize recipients and amounts, used to record prize expenditure. |
| Event P&L | `eventProfitAndLoss` | Entry income minus event costs (venue, arbiters, prizes, refreshments) for a single event. |
| Chess-results export | `chessResultsExport` | A file produced for uploading results to chess-results.com. **Export only in MVP** — no in-house pairing engine (feature 018). |

## G. Platform & engineering

| Term | Code identifier | Definition |
|---|---|---|
| Club clock | `ClubClock` | The only service allowed to read the current date/time and convert it to club-local dates (Article 13). |
| Organisation scope | `orgId` | The tenant column on every tenant-scoped table, applied automatically (Article 15). |
| Audit log | `auditLog` | Append-only record of every domain write: actor, timestamp, entity, action, before/after, request id (Article 5). |
| Idempotency key | `idempotencyKey` | Client-supplied header making a money-mutating request safe to retry (Article 7). |
| Idempotency record | `idempotencyRecord` | Stored key, request fingerprint and previous response, so a replay returns the original result. |
| Document sequence | `documentSequence` | Per `(organisation, document type, year)` counter that produces gapless document numbers (Article 4). |
| Document renderer | `documentRenderer` | Platform service that turns a numbered document record plus a template into a stored artefact. One mechanism serves receipts, invoices, credit notes and statements, so receipting is designed in rather than bolted on. |
| Rendered document | `renderedDocument` | The immutable stored artefact produced by `documentRenderer` for one document number. A reprint is a new artefact marked `COPY`; the original is never overwritten. |
| Error code | `errorCode` | Stable machine-readable code in the shared error envelope, e.g. `MEMBERSHIP_ALREADY_ACTIVE`. |
| Error envelope | `ApiError` | The single response shape for failures: `{ code, message, details[] }`. |
| Seed data | `seed` | Idempotent reference rows installed by migration: chart of accounts, payment methods, roles, membership categories. |
| Requirement ID | `US-` / `BR-` / `AC-` | Traceability identifiers linking stories, business rules and acceptance criteria to tasks and tests. |

---

## Terms deliberately avoided

| Avoid | Use instead | Why |
|---|---|---|
| "Fee" on its own | `dues`, `entryFee`, `registrationFee` | Ambiguous between membership money and competition money — the single most common source of reporting confusion in clubs. |
| "Subscription fee" | `dues` | Two names for one amount invites two code paths. |
| "Customer" / "Client" | `member`, `buyer`, `payer` | The club has members, not customers. |
| "User" meaning a member | `person` / `member` / `userAccount` | A person can be a member without being an account holder (Article 14). |
| "Delete" on financial/stock data | `void` / `reversal` | Article 4: history is append-only. |
| "Transaction" | `journalEntry`, `payment`, `sale` | Overloaded; always name the specific artefact. |
| "Equipment" for sale stock | `saleStock` vs `clubAsset` | Conflating them breaks both stock valuation and asset tracking. |
| "Balance" without a subject | `duesBalance`, `stockOnHand`, `accountBalance` | Every balance states what it is a balance of. |
| "Age", "age band", "DOB" as a person attribute | `isJunior` for the classification; a feature-owned age value only where a named rule demands one | No MVP rule needs a numeric age, so none is stored (`OQ-001-07`, ADR-005). A future age field must name its rule, live on the record that needs it, and bring its own ADR. |

---

## Maintenance

- Additions arrive via a spec's section 11 and are merged **before** that spec is
  marked approved.
- Renaming a term is a breaking change: it requires an ADR and a migration of code
  identifiers, because Article 11 forbids synonyms living side by side.


