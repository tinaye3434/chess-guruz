# 001 — Implementation plan

| Field | Value |
|---|---|
| Spec | `specs/001-platform-foundation/spec.md` (`Status: approved`) |
| Status | approved |
| Stack | NestJS + Prisma + PostgreSQL, Next.js, `packages/shared` |
| Last reviewed | 2026-12-08 |

> **This document describes HOW.** It may only be written once the spec is
> approved. Anything irreversible gets an ADR in `docs/decisions/`.

Resolves `OQ-001-01` (hosting) and `OQ-001-06` (sessions). Leaves `OQ-001-05`
(offline event desk, 010) open by design. `OQ-001-07` (age capture) is resolved as
excluded from MVP scope: no date of birth, birth year or age band is stored anywhere
(`BR-001-28`, ADR-005).

---

## 1. Decisions & tradeoffs

| # | Decision | Alternatives rejected | Why | ADR |
|---|---|---|---|---|
| 1 | Money is `amount_minor BIGINT` in the database, **capped at 2,147,483,647 minor units per value** by the `Money` constructor and a `CHECK` constraint, serialised as a JSON number. | `NUMERIC`/`Decimal`; `FLOAT`; JSON string amounts | Integers cannot lose a cent. `int4` as the *column* would cap *sums* as well, so the column is wide and the ceiling is an explicit policy constant checked in one place. The cap stays below `2^53`, so every amount is exactly representable in JavaScript. | ADR-001 |
| 2 | One `LedgerService` owns `journal_entry`/`journal_line`; domain modules call it **inside their own transaction** and never touch those tables. 001 creates no journal tables — it fixes the contract 003 implements. | Each module posting its own rows; a separate ledger microservice | Two sources of cash truth is the failure this project exists to prevent. Writing the boundary now stops 003 from inventing "payments" and "ledger" as parallel truths. | ADR-002 |
| 3 | Tenancy: `org_id uuid NOT NULL` on every tenant table, a Prisma client extension driven by `AsyncLocalStorage`, plus **PostgreSQL RLS forced** with `app.org_id` set per transaction. Runtime DB role cannot bypass RLS; migrations use a separate owner role. Cross-organisation reads return **404**, never 403. | Trusting `WHERE org_id = ?` in every repository; schema-per-tenant; database-per-tenant | Article 15 demands structure, not discipline. RLS is the backstop that survives a forgotten filter. 404 avoids confirming that another club's record exists. | ADR-003 |
| 4 | Sessions are **opaque tokens hashed in Postgres**, sent as an `httpOnly` cookie on a single origin (`/api` → backend, `/` → frontend, one proxy). Sliding expiry 30 days, idle timeout 8 hours, rotation on privilege change, immediate revocation, "sign out everywhere". **No JWT, no refresh-token pair, no cache layer.** | JWT access + rotating refresh; Redis session store | One DB lookup per request is free at club scale and makes `BR-001-12` ("no cached permission outlives the request") trivially true. A volunteer's stolen phone is revoked from the Users screen rather than by waiting for a token to expire. Same-origin keeps the cookie same-site, removing a whole CSRF class. Resolves `OQ-001-06`. | — |
| 5 | Hosting: **one small VPS, Docker Compose** (Postgres + backend + frontend), Caddy terminating TLS on one domain, nightly `pg_dump --format=custom` copied off-host. No managed services, no Kubernetes, no message broker, no Redis. | Managed Postgres + PaaS; serverless; Kubernetes | The operator must be able to restore it alone from the runbook (Articles 9, 16). One host is one place to look when it breaks. Resolves `OQ-001-01`. | ADR-006 |
| 6 | Document rendering produces **PDF via `pdfkit`** (pure JS, no headless browser) and stores the bytes in Postgres (`bytea`) with a SHA-256. Templates are versioned rows, seeded for `ORG` (active) and `RCP`/`INV`/`CRN`/`SUB`/`EXP` (inactive until their owning feature). | HTML→PDF via Chromium; rendering on demand at read time; storing files on disk or S3 | No second datastore and no 400 MB browser in the image (Article 9). Storing the artefact is what makes `BR-001-25`/`BR-001-26` checkable: the bytes a parent was handed must be reproducible a year later. On-demand rendering cannot prove that. | — |
| 7 | 001 ships exactly **one live document type, `ORG`** — the club profile sheet rendered from the `organization` row — so numbering and rendering are exercised against real persisted data with no business logic from a later feature. `AC-001-20`/`AC-001-21` are proved with `ORG` here and re-proved with `RCP` in 003. | A test-only fake provider; waiting for 003 to prove rendering | A test-only seam proves the mechanism is not lying, but proves nothing about a real row, a real template and a real reprint. A printable club profile is useful anyway (league entry forms, noticeboard). Cost: one extra document type, cheap to keep. | — |
| 8 | `documentSequence.nextValue` advances with a single `UPDATE … RETURNING` **inside the writing transaction**, so a rollback releases the number and a gap is impossible by construction. | PostgreSQL `SEQUENCE` objects (gap on rollback); a cached counter | `BR-001-17`/`AC-001-21` require no gap after a failed transaction, which sequences cannot promise. Row locking on `(org, type, year)` serialises harmlessly at club volume. | — |
| 9 | Spec §9 gains `platform.person.read`/`create`/`update`, granted to `secretary` (all three) and `treasurer` (read). Matrix label becomes **v0.3**. | Reusing `platform.user.*` for people | `US-001-07`/`AC-001-13` require a secretary to create a person with no account, and no permission covered it — Article 6 forbids an unguarded endpoint. A person is not an account (Article 14). | — |
| 10 | Argon2id via `@node-rs/argon2` (prebuilt binaries); parameters in one config module; hash upgraded on next successful sign-in when parameters change. | `argon2` (native build); bcrypt | `BR-001-08` names Argon2id. Prebuilt binaries mean `pnpm install` needs no C++ toolchain on a volunteer's laptop. | — |
| 11 | Idempotency is a `(org_id, key)` unique row holding the request fingerprint and the response, written in the same transaction as the effect, swept after 7 days. | A cache-side lock; client-side dedupe | `BR-001-19`–`BR-001-21`. Storing the response means a replay returns byte-identical output instead of a re-derived one. | — |
| 12 | The audit trail is written by a **Prisma client extension** over a registry of audited models, with a coverage test that fails when a new model is unregistered. | Per-service audit calls; database triggers as the only mechanism | Article 5 says automatic, not opt-in. The coverage test is what stops a later feature quietly opting out. | — |
| 13 | Break-glass recovery = a **one-time recovery code** printed at first-run setup, stored only as a hash, redeemable once via `pnpm admin:recover` on the host. | Email-based recovery; a second hidden admin; direct DB edits | `BR-001-24` needs a path that works when the only admin is locked out *and* email is broken. Direct DB edits are unreviewable and leave no trail. | ADR-004 |
| 14 | `ClubClock` is the only module reading wall-clock time; ESLint bans `new Date()`/`Date.now()` elsewhere and bans `Decimal` in domain services. | Convention plus code review | Articles 2 and 13 are enforced by the compiler or they are enforced by whoever remembers. | — |
| 15 | Runtime is **Node 26 LTS "Lithium"**: `.nvmrc` `26`, `engines.node` `>=26.0.0 <27.0.0`, `packageManager` `pnpm@10`, images `FROM node:26-alpine`. pnpm is installed with npm, never with corepack. | Node 24 LTS (the previous line, supported to 2028-04-30); Node 27 (alpha until 2027-04-22, LTS 2027-10-20); an unpinned `node` | 26 is the newest LTS line and is maintained until 2029-04-30, so it cannot reach end-of-life inside this project's horizon, whereas a feature built in 2028 would be. It is also the version the development machine already runs, so the pin agrees with local work instead of being worked around. `corepack` is unbundled from Node 26, which is why the package manager is pinned by `packageManager` and installed with npm. | — |
| 16 | **ESM in every package** (`"type": "module"`, `module`/`moduleResolution` `nodenext`, `.js` extensions on relative imports), typechecked by TypeScript `^6.0.3`, with `packages/shared` consumed as TypeScript source. | CommonJS + `ts-node`-style interop; TypeScript 7 (the native port); no compile check at all | NestJS 12 (`@nestjs/core@12.6.3`) and Prisma 7 both publish as `"type": "module"`, so CommonJS would be the compatibility shim rather than the norm. TypeScript stays on 6 because `typescript-eslint@8.75.0` declares a peer range of `<6.1.0`: moving to 7 would mean linting with a parser that does not claim to support it, and the Article 2/13 bans *are* the lint. Consuming the shared package as source means a contract change breaks the backend and the frontend in the same typecheck, with no build step to forget. | — |

### 1.1 Dependency additions (Article 9)

Each addition states its operational cost, because Article 9 requires it.

| Addition | Scope | Operational cost |
|---|---|---|
| `@node-rs/argon2` | backend | Prebuilt native binary per platform; rebuilt when the Node major version changes |
| `pdfkit` | backend | Pure JS, no system libraries; font files vendored into the repo |
| `zod` + `nestjs-zod` | shared + backend | One schema source for DTOs and the error envelope |
| `@tanstack/react-query` | frontend | Client-side cache only; no server-side component |
| `pino` via `nestjs-pino` | backend | Structured logs carrying the Article 8 redaction hook |
| `vitest` | backend, shared (dev only) | Test runner; CI installs it and runs it, nothing ships it to production |
| `pg` | backend | The Prisma 7 driver adapter's client (`T-001-05`) **and** the test harness's connection (`T-001-05a`) — one dependency for both, so schema assertions do not need a generated client to exist first |
| Caddy container | host | One more process to keep patched; it owns TLS certificates |

Nothing else is added: no broker, no cache, no second datastore, no search engine, no
headless browser.

## 2. Data model delta

Prisma models added by this feature. Every tenant-scoped model carries
`org_id uuid` plus an index (Article 15). No deletes on financial or stock tables
(Article 4) — 001 creates no financial or stock tables, but `audit_log` and
`rendered_document` are append-only here.

`organization` is the tenant root and is the only model without `org_id`.

```prisma
model Organization {
  id                       String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  name                     String   @db.VarChar(160)
  currency                 String   @db.Char(3)
  timezone                 String   @db.VarChar(64)   // IANA name, validated against Intl
  financialYearStartMonth  Int      @map("financial_year_start_month") @db.SmallInt
  email                    String?  @db.VarChar(254)
  phone                    String?  @db.VarChar(32)
  addressLine1             String?  @map("address_line1") @db.VarChar(160)
  addressLine2             String?  @map("address_line2") @db.VarChar(160)
  city                     String?  @db.VarChar(80)
  logoContentType          String?  @map("logo_content_type") @db.VarChar(64)
  logoBytes                Bytes?   @map("logo_bytes")
  setupCompletedAt         DateTime? @map("setup_completed_at") @db.Timestamptz(3)
  currencyFrozenAt         DateTime? @map("currency_frozen_at") @db.Timestamptz(3)
  financialYearFrozenAt    DateTime? @map("financial_year_frozen_at") @db.Timestamptz(3)
  dualControlEnabled       Boolean  @default(false) @map("dual_control_enabled")
  recoveryCodeHash         String?  @map("recovery_code_hash") @db.VarChar(255)
  recoveryCodeUsedAt       DateTime? @map("recovery_code_used_at") @db.Timestamptz(3)
  createdAt                DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt                DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@map("organization")
}

model OrganizationSetting {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId     String   @map("org_id") @db.Uuid
  key       String   @db.VarChar(64)
  value     Json
  updatedAt DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@unique([orgId, key])
  @@index([orgId])
  @@map("organization_setting")
}

model Person {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId        String   @map("org_id") @db.Uuid
  firstName    String   @map("first_name") @db.VarChar(80)
  lastName     String   @map("last_name") @db.VarChar(80)
  displayName  String?  @map("display_name") @db.VarChar(120)
  createdBy    String?  @map("created_by") @db.Uuid
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  contactPoints ContactPoint[]

  @@index([orgId, lastName, firstName])
  @@map("person")
}

model ContactPoint {
  id        String            @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId     String            @map("org_id") @db.Uuid
  personId  String            @map("person_id") @db.Uuid
  type      ContactPointType
  value     String            @db.VarChar(254)
  isPrimary Boolean           @default(false) @map("is_primary")
  createdAt DateTime          @default(now()) @map("created_at") @db.Timestamptz(3)

  person Person @relation(fields: [personId], references: [id])

  @@index([orgId, personId])
  @@map("contact_point")
}

enum ContactPointType {
  email
  phone
  // No `postal`: an address needs five fields and no MVP rule reads one (ADR-008).
}
```

**Deliberately absent:** no date of birth, **no age signal of any kind** (no birth year, no
age band — `BR-001-28`, `OQ-001-07`), no membership fields, no household or guardian link,
**no postal address of any kind** (`OQ-002-03` resolved by ADR-008 — the only address in the
platform is the organisation's own, which `ORG` documents print). 002 extends `person`; it
must not create a second person table (spec §5, `BR-001-28`). Age, if a later feature ever
needs it, belongs on that feature's own entry record — never here.

### 2.1 Identity and sessions

```prisma
model UserAccount {
  id                 String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId              String    @map("org_id") @db.Uuid
  personId           String    @map("person_id") @db.Uuid
  email              String    @db.VarChar(254)  // stored already lowercased + trimmed
  passwordHash       String?   @map("password_hash") @db.VarChar(255)
  status             AccountStatus @default(invited)
  mustChangePassword Boolean   @default(false) @map("must_change_password")
  activatedAt        DateTime? @map("activated_at") @db.Timestamptz(3)
  deactivatedAt      DateTime? @map("deactivated_at") @db.Timestamptz(3)
  deactivatedBy      String?   @map("deactivated_by") @db.Uuid
  lastSignInAt       DateTime? @map("last_sign_in_at") @db.Timestamptz(3)
  createdAt          DateTime  @default(now()) @map("created_at") @db.Timestamptz(3)
  updatedAt          DateTime  @updatedAt @map("updated_at") @db.Timestamptz(3)

  sessions    Session[]
  userRoles   UserRole[]
  invitations Invitation[]
  resetTokens PasswordResetToken[]

  @@index([orgId, email])
  @@map("user_account")
}

enum AccountStatus {
  invited
  active
  deactivated
}

model Session {
  id                String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId             String    @map("org_id") @db.Uuid
  userAccountId     String    @map("user_account_id") @db.Uuid
  tokenHash         String    @unique @map("token_hash") @db.VarChar(64) // sha256 hex
  issuedAt          DateTime  @default(now()) @map("issued_at") @db.Timestamptz(3)
  lastUsedAt        DateTime  @default(now()) @map("last_used_at") @db.Timestamptz(3)
  idleExpiresAt     DateTime  @map("idle_expires_at") @db.Timestamptz(3)
  absoluteExpiresAt DateTime  @map("absolute_expires_at") @db.Timestamptz(3)
  revokedAt         DateTime? @map("revoked_at") @db.Timestamptz(3)
  revokedReason     String?   @map("revoked_reason") @db.VarChar(64)
  userAgent         String?   @map("user_agent") @db.VarChar(255)
  ipHash            String?   @map("ip_hash") @db.VarChar(64)

  userAccount UserAccount @relation(fields: [userAccountId], references: [id])

  @@index([orgId, userAccountId])
  @@map("session")
}

model Invitation {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId         String    @map("org_id") @db.Uuid
  email         String    @db.VarChar(254)
  personId      String?   @map("person_id") @db.Uuid
  userAccountId String?   @map("user_account_id") @db.Uuid
  roleCodes     String[]  @map("role_codes") @db.VarChar(40) // granted on accept
  tokenHash     String    @unique @map("token_hash") @db.VarChar(64)
  issuedBy      String    @map("issued_by") @db.Uuid
  issuedAt      DateTime  @default(now()) @map("issued_at") @db.Timestamptz(3)
  expiresAt     DateTime  @map("expires_at") @db.Timestamptz(3)
  consumedAt    DateTime? @map("consumed_at") @db.Timestamptz(3)
  supersededAt  DateTime? @map("superseded_at") @db.Timestamptz(3)

  userAccount UserAccount? @relation(fields: [userAccountId], references: [id])

  @@index([orgId, email])
  @@map("invitation")
}

model PasswordResetToken {
  id              String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId           String    @map("org_id") @db.Uuid
  userAccountId   String    @map("user_account_id") @db.Uuid
  tokenHash       String    @unique @map("token_hash") @db.VarChar(64)
  issuedAt        DateTime  @default(now()) @map("issued_at") @db.Timestamptz(3)
  expiresAt       DateTime  @map("expires_at") @db.Timestamptz(3)
  consumedAt      DateTime? @map("consumed_at") @db.Timestamptz(3)
  requestedIpHash String?   @map("requested_ip_hash") @db.VarChar(64)

  userAccount UserAccount @relation(fields: [userAccountId], references: [id])

  @@index([orgId, userAccountId])
  @@map("password_reset_token")
}

model SignInAttempt {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId           String?  @map("org_id") @db.Uuid   // null before the org is known
  emailNormalised String   @map("email_normalised") @db.VarChar(254)
  ipHash          String   @map("ip_hash") @db.VarChar(64)
  succeeded       Boolean
  failureReason   String?  @map("failure_reason") @db.VarChar(40)
  occurredAt      DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  @@index([emailNormalised, occurredAt])
  @@index([ipHash, occurredAt])
  @@map("sign_in_attempt")
}
```

### 2.2 Roles and permissions

```prisma
model Role {
  id        String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId     String   @map("org_id") @db.Uuid
  code      String   @db.VarChar(40)   // admin, treasurer, secretary, arbiter, coach, shop_volunteer, member
  name      String   @db.VarChar(80)
  isSystem  Boolean  @default(true) @map("is_system")
  createdAt DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  permissions RolePermission[]
  userRoles   UserRole[]

  @@unique([orgId, code])
  @@map("role")
}

model Permission {
  id   String @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  code String @unique @db.VarChar(80)   // global catalogue, typed in packages/shared

  roles RolePermission[]

  @@map("permission")
}

model RolePermission {
  roleId       String @map("role_id") @db.Uuid
  permissionId String @map("permission_id") @db.Uuid

  role       Role       @relation(fields: [roleId], references: [id])
  permission Permission @relation(fields: [permissionId], references: [id])

  @@id([roleId, permissionId])
  @@map("role_permission")
}

model UserRole {
  id            String    @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId         String    @map("org_id") @db.Uuid
  userAccountId String    @map("user_account_id") @db.Uuid
  roleId        String    @map("role_id") @db.Uuid
  grantedBy     String    @map("granted_by") @db.Uuid
  grantedAt     DateTime  @default(now()) @map("granted_at") @db.Timestamptz(3)
  revokedAt     DateTime? @map("revoked_at") @db.Timestamptz(3)
  revokedBy     String?   @map("revoked_by") @db.Uuid

  userAccount UserAccount @relation(fields: [userAccountId], references: [id])
  role        Role        @relation(fields: [roleId], references: [id])

  @@index([orgId, userAccountId])
  @@map("user_role")
}
```

Roles are **soft-revoked** (`revoked_at`), never deleted, so an audit record naming a
role assignment still resolves years later (`BR-001-11`, `BR-001-14`).

### 2.3 Audit, idempotency and documents

```prisma
model AuditLog {
  id             String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId          String   @map("org_id") @db.Uuid
  actorAccountId String?  @map("actor_account_id") @db.Uuid
  actorPersonId  String?  @map("actor_person_id") @db.Uuid
  action         String   @db.VarChar(16)  // create|update|void|role_grant|role_revoke|sign_in|recovery
  entity         String   @db.VarChar(64)
  entityId       String?  @map("entity_id") @db.Uuid
  before         Json?
  after          Json?
  requestId      String   @map("request_id") @db.VarChar(40)
  ipHash         String?  @map("ip_hash") @db.VarChar(64)
  occurredAt     DateTime @default(now()) @map("occurred_at") @db.Timestamptz(3)

  @@index([orgId, entity, entityId, occurredAt])
  @@index([orgId, occurredAt])
  @@index([orgId, actorAccountId, occurredAt])
  @@map("audit_log")
}

model IdempotencyRecord {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId        String   @map("org_id") @db.Uuid
  key          String   @map("idempotency_key") @db.VarChar(120)
  endpoint     String   @db.VarChar(160)
  requestHash  String   @map("request_hash") @db.VarChar(64)
  statusCode   Int      @map("status_code") @db.SmallInt
  responseBody Json     @map("response_body")
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(3)
  expiresAt    DateTime @map("expires_at") @db.Timestamptz(3)

  @@unique([orgId, key])
  @@index([expiresAt])
  @@map("idempotency_record")
}

model DocumentSequence {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId        String   @map("org_id") @db.Uuid
  documentType String   @map("document_type") @db.VarChar(8)  // ORG, RCP, INV, CRN, SUB, EXP
  year         Int      @db.SmallInt
  lastValue    Int      @default(0) @map("last_value")        // last number issued
  updatedAt    DateTime @updatedAt @map("updated_at") @db.Timestamptz(3)

  @@unique([orgId, documentType, year])
  @@map("document_sequence")
}

model DocumentTemplate {
  id           String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId        String?  @map("org_id") @db.Uuid        // null = shipped default
  documentType String   @map("document_type") @db.VarChar(8)
  version      Int      @db.SmallInt
  isActive     Boolean  @default(false) @map("is_active")
  title        String   @db.VarChar(120)
  rendererKey  String   @map("renderer_key") @db.VarChar(40) // provider registered in code
  body         Json     // labels, field order, footer text — data, not code
  createdAt    DateTime @default(now()) @map("created_at") @db.Timestamptz(3)

  @@unique([orgId, documentType, version])
  @@index([documentType, isActive])
  @@map("document_template")
}

model RenderedDocument {
  id              String   @id @default(dbgenerated("gen_random_uuid()")) @db.Uuid
  orgId           String   @map("org_id") @db.Uuid
  documentType    String   @map("document_type") @db.VarChar(8)
  documentNumber  String   @map("document_number") @db.VarChar(24) // ORG-2026-000001
  copySeq         Int      @default(0) @map("copy_seq")            // 0 = original, >0 = COPY
  templateVersion Int      @map("template_version") @db.SmallInt
  sourceModule    String   @map("source_module") @db.VarChar(40)
  sourceEntityId  String   @map("source_entity_id") @db.Uuid      // e.g. the organization id
  snapshot        Json     // exact data rendered, frozen at render time
  contentType     String   @map("content_type") @db.VarChar(64)   // application/pdf
  byteSize        Int      @map("byte_size")
  sha256          String   @db.VarChar(64)
  content         Bytes
  renderedBy      String   @map("rendered_by") @db.Uuid
  renderedAt      DateTime @default(now()) @map("rendered_at") @db.Timestamptz(3)

  @@unique([orgId, documentNumber, copySeq])
  @@index([orgId, documentType, documentNumber])
  @@map("rendered_document")
}
```

### 2.4 Constraints, indexes and on-delete behaviour

| Table | Constraint | Reason |
|---|---|---|
| `user_account` | `UNIQUE INDEX ON (org_id, lower(email))` (raw SQL, not expressible in Prisma) | `BR-001-07` — `Treasurer@Club.org` and `treasurer@club.org` are one address |
| `user_account` | `UNIQUE INDEX ON (org_id, person_id) WHERE status = 'active'` | `BR-001-06` — at most one *active* account per person, replacements allowed after deactivation (`AC-001-23`) |
| `contact_point` | `UNIQUE INDEX ON (org_id, person_id, type) WHERE is_primary` | One primary contact per type; a second primary is a data defect, not a display preference |
| `role` | `UNIQUE (org_id, code)` | Roles are seeded per organisation |
| `document_sequence` | `UNIQUE (org_id, document_type, year)` | `BR-001-17` — the lock row for gap-free allocation |
| `rendered_document` | `UNIQUE (org_id, document_number, copy_seq)` | `BR-001-26` — the original (`copy_seq = 0`) can exist exactly once |
| `idempotency_record` | `UNIQUE (org_id, key)` | `BR-001-20` — one replay target per key |
| `audit_log` | `REVOKE UPDATE, DELETE` from the runtime DB role | `BR-001-14`, `AC-001-07` — the database, not the application, is what refuses |
| `rendered_document` | `REVOKE UPDATE, DELETE` from the runtime DB role | `BR-001-26` — a reprint inserts, it never overwrites |
| `person`, `user_account`, `user_role` | `ON DELETE RESTRICT` | Nothing that an audit record points at may vanish |

## 3. State machines

Illegal transitions are refused by the service layer (`transition_not_allowed`) and, where
a single column makes it possible, by a `CHECK`/trigger as well — never by hiding a button.

**Organisation**

```
setup (no currency frozen) ──first money document in a later feature OR explicit finalise──> active
                                    │
                                    └──> currency + financial-year start are frozen (one-way, BR-001-01)
```

`setup → active` on finalise; there is no reverse transition. Once frozen, a currency
change requires a runbook migration, not an endpoint.

**User account**

```
invited ──accept invitation──> active ──deactivate──> deactivated
                                 ^                        │
                                 └────reactivate──────────┘
```

`deactivated → active` is allowed (volunteer comes back) but always audited. The
`deactivated → nothing` path is refused when it is the **last active admin**
(`BR-001-23`, `AC-001-18`). Accounts are never deleted (`BR-001-11`).

**Invitation**

```
issued ──consume──> consumed
   │
   ├──time passes 72h──> expired (evaluated at use time; no sweep required)
   └──new invitation to same email──> superseded (BR-001-09)
```

**Session**

```
issued ──request──> last_used_at refreshed ──8h idle──> expired
   │                                          └──30d absolute──> expired
   ├──sign out / sign out everywhere / password change / role change──> revoked
   └──never──> rotated (the token itself does not change; privileges are re-read per request)
```

**Rendered document**

Neither stateful nor mutable: `copy_seq = 0` is the original, each reprint inserts
`copy_seq + 1` marked `COPY` (`BR-001-26`). No update path exists.

## 4. API surface

All paths are `/v1`. Every route asserts exactly one named permission (Article 6) except
the four public authentication routes, which are rate-limited instead.

| Method | Path | Permission | Idempotent | Notes |
|---|---|---|---|---|
| POST | `/v1/setup` | public (only while `setup_completed_at IS NULL`) | yes | First-run: creates organisation, first person, first account with `admin`, returns the **recovery code once** |
| POST | `/v1/auth/sign-in` | public | no | Sets session cookie; `AC-001-02`, `AC-001-03` |
| POST | `/v1/auth/sign-out` | session | yes | Revokes the current session |
| POST | `/v1/auth/sign-out-all` | session | yes | Revokes every session of the account |
| GET | `/v1/auth/session` | session | yes | Current person, roles, effective permissions |
| POST | `/v1/auth/invitations/accept` | public (token) | yes | Sets name + password, activates account |
| POST | `/v1/auth/password/forgot` | public | yes | Always 202, never reveals whether the email exists |
| POST | `/v1/auth/password/reset` | public (token) | yes | Consumes token, revokes all sessions |
| GET | `/v1/organisation` | `platform.organisation.read` | yes | Includes frozen-field flags |
| PATCH | `/v1/organisation` | `platform.organisation.update` | yes | Refuses frozen fields with `ORG_FIELD_FROZEN` |
| POST | `/v1/organisation/finalise` | `platform.organisation.finalise` | yes | One-way freeze of currency + FY start |
| PUT | `/v1/organisation/logo` | `platform.organisation.update` | yes | PNG/JPEG, ≤ 512 KB, stored in `organization` |
| GET | `/v1/people` | `platform.person.read` | yes | Search by name/contact, paginated |
| POST | `/v1/people` | `platform.person.create` | yes | No date of birth field exists (`BR-001-28`) |
| GET | `/v1/people/:id` | `platform.person.read` | yes | Cross-org id → 404 |
| PATCH | `/v1/people/:id` | `platform.person.update` | yes | Audited before/after |
| GET | `/v1/users` | `platform.user.read` | yes | Account list with roles + status |
| POST | `/v1/users/invitations` | `platform.user.invite` | yes (`Idempotency-Key`) | Refuses duplicate email case-insensitively (`AC-001-22`) |
| POST | `/v1/users/:id/deactivate` | `platform.user.deactivate` | yes | Refused for last admin (`AC-001-18`) |
| POST | `/v1/users/:id/reactivate` | `platform.user.deactivate` | yes | Audited |
| POST | `/v1/users/:id/roles` | `platform.role.assign` | yes | Body `{ roleCodes[] }`; rotates that user's sessions |
| DELETE | `/v1/users/:id/roles/:roleCode` | `platform.role.assign` | yes | Soft revoke; refused for last admin (`BR-001-23`) |
| GET | `/v1/roles` | `platform.role.read` | yes | Seeded roles and their permissions |
| GET | `/v1/audit` | `platform.audit.read` | yes | Filter actor, entity, entityId, date range; paginated |
| GET | `/v1/documents/sequences` | `platform.sequence.read` | yes | Current value per `(type, year)` |
| POST | `/v1/documents/organisation-profile` | `platform.document.render` | yes (`Idempotency-Key`) | Allocates the next `ORG` number **and** renders it (`AC-001-17`) |
| POST | `/v1/documents/:documentNumber/reprint` | `platform.document.render` | yes | Inserts `copy_seq + 1` marked `COPY` (`AC-001-20`) |
| GET | `/v1/documents/:documentNumber` | `platform.document.read` | yes | Metadata for every artefact of that number |
| GET | `/v1/documents/:documentNumber/content` | `platform.document.read` | yes | `?copySeq=0` default; streams the stored PDF |
| GET | `/v1/me` | `core.profile.update` | yes | Own person + contacts |
| PATCH | `/v1/me` | `core.profile.update` | yes | Name and contacts only; cannot change own roles |
| GET | `/v1/health` | `platform.health.read` | yes | DB reachable, migration count, build version |
| GET | `/healthz` | public | yes | Liveness for the container only, no data |

**Conventions.** Errors use the shared envelope `{ code, message, details[] }`. Lists
accept `?page&pageSize&sort&filter` with `pageSize ≤ 100`. Money-mutating `POST`s require
`Idempotency-Key` (Article 7) — in 001 that is `/v1/documents/organisation-profile` and
`/v1/users/invitations`, plus `/v1/setup`.

## 5. Domain logic notes

### 5.1 Where each rule is enforced

| Rule | Enforced in | Note |
|---|---|---|
| `BR-001-01` currency immutable | `OrganisationService.finalise` + freeze columns, plus a guard in `Money.assertSameCurrency` | Two places on purpose: the service gives a good error, the constraint survives a bad future service |
| `BR-001-02` timezone boundaries | `ClubClock` only; ESLint bans `new Date()`/`Date.now()` elsewhere | Boundary tests at 23:40 local, 29 Feb, and both sides of a year roll |
| `BR-001-03` / `BR-001-04` scoping | Prisma extension (inject on write, filter on read) **and** RLS; cross-org read returns 404 | Both, because the extension can be dodged by `$queryRaw` and RLS cannot be dodged at all |
| `BR-001-05` person without account | Separate `person` / `user_account` tables with an optional link | No code path creates an account as a side effect of creating a person |
| `BR-001-06` one active account per person | Partial unique index + `AccountService` pre-check | The index is the truth; the pre-check turns a 500 into `PERSON_ACCOUNT_EXISTS` |
| `BR-001-07` email uniqueness | `normaliseEmail()` in `packages/shared` at every entry point + functional unique index | The index is on `lower(email)`, so a bypass still fails |
| `BR-001-08` passwords | `PasswordService` (Argon2id, `m=19456 KiB, t=2, p=1`), `≥ 12` code points checked before hashing | Never logged: the field is tagged `personal` and redacted |
| `BR-001-09` invitations | `InvitationService.issue/consume`; expiry evaluated at use time | No cron needed; superseded rows stay for the trail |
| `BR-001-10` rate limiting | `SignInThrottle` reading `sign_in_attempt` (5 per email / 15 min → 15 min lockout; 20 per IP / 15 min) | Lockout reports remaining seconds, never "user not found" |
| `BR-001-11` deactivate not delete | `UserAccount.status`; no delete route exists | `ON DELETE RESTRICT` from `audit_log` is the structural backstop |
| `BR-001-12` union of roles | `PermissionResolver` recomputes from `user_role` + `role_permission` on **every** request | No cache, so revoking a role takes effect on the next request without a re-login (`AC-001-05`) |
| `BR-001-13` auditing | Prisma client extension over an `AUDITED_MODELS` registry | A coverage test fails when a model is unregistered |
| `BR-001-14` append-only audit | `REVOKE UPDATE, DELETE` in migration `0006` | `AC-001-07` asserts the database refuses |
| `BR-001-15` no PII in logs | `pino` redact paths + a `@Personal()` decorator; a test asserts the emitted line | Tagged: email, phone, password, token, person name |
| `BR-001-16` money ceiling | `Money.of()` throws `MONEY_OVERFLOW` above `2_147_483_647`; later money tables add `CHECK (amount_minor BETWEEN 1 AND 2147483647)` | 001 ships the value object and the constant; no money table yet |
| `BR-001-17` / `BR-001-18` numbering | `DocumentNumberService.allocate(tx, type)` | See 5.2 |
| `BR-001-19`–`BR-001-21` idempotency | `IdempotencyInterceptor` on decorated routes | See 5.3 |
| `BR-001-22` no second-person requirement | Design constraint; the solo-operator smoke test (`T-001-25`) is the check | `dualControlEnabled` exists and is `false`; nothing reads it in 001 |
| `BR-001-23` last admin | `AccountService.deactivate` / `RoleService.revoke` count active `admin` accounts **inside the transaction**, then refuse | Counted, never cached — a stale count is exactly the bug that locks the club out |
| `BR-001-24` break-glass | `pnpm admin:recover` + `recovery_code_hash` | See 5.5 |
| `BR-001-25`–`BR-001-27` rendering | `DocumentRenderService` | See 5.4 |
| `BR-001-28` no date of birth | The field does not exist; DTOs are strict, so an unexpected `dateOfBirth` key is a 400 rather than a silent drop | `AC-001-13` asserts it |

### 5.2 Gap-free number allocation

```sql
-- inside the caller's transaction, after the document data is ready
INSERT INTO document_sequence (id, org_id, document_type, year, last_value)
VALUES (gen_random_uuid(), $orgId, $type, $year, 1)
ON CONFLICT (org_id, document_type, year)
DO UPDATE SET last_value = document_sequence.last_value + 1, updated_at = now()
RETURNING last_value;
```

`ON CONFLICT DO UPDATE` takes a row lock, so two concurrent documents serialise instead of
colliding. `year` comes from `ClubClock.clubYear(date, organisation)` — never
`new Date().getFullYear()` — which is what makes `AC-001-11` true at 23:40 on 31 December.
The value is formatted `<TYPE>-<YYYY>-<NNNNNN>`; rolling back the transaction rolls back the
increment, so a failed write consumes no number (`AC-001-21`).

### 5.3 Idempotency flow

1. Route marked `@Idempotent()`. Missing header → `IDEMPOTENCY_KEY_REQUIRED` (422).
2. Canonicalise the JSON body and `sha256` it → `requestHash`.
3. `SELECT … FOR UPDATE` on `(org_id, key)`:
   - absent → proceed and insert the row **in the same transaction** as the effect;
   - present, same `requestHash` → return the stored `statusCode` and body, no second effect;
   - present, different `requestHash` → `IDEMPOTENCY_KEY_CONFLICT` (409).
4. `pnpm sweep` deletes rows past `expiresAt` (7 days), never earlier.

### 5.4 Rendering pipeline

`DocumentRenderService.render(tx, { documentType, documentNumber, actor })`:

1. Resolve the active `documentTemplate` for the type; unknown type →
   `DOCUMENT_TYPE_UNKNOWN`.
2. Resolve the provider by `rendererKey` from the in-code `DocumentProviderRegistry`
   (`orgProfileProvider` in 001; `receiptProvider` arrives with 003).
3. The provider loads the source row **inside the same transaction** and returns the
   snapshot object. Nothing is accepted from the client (`BR-001-25`).
4. `pdfkit` lays the snapshot out using the template body (labels, order, footer, logo).
   Money is formatted by `formatMinor()` in `packages/shared` — one place, so no document
   ever formats money its own way.
5. Insert `rendered_document` with `copySeq = 0`, or `max(copy_seq) + 1` on reprint, plus
   `byteSize` and `sha256`. PDF metadata carries the document number, and a `COPY`
   watermark is drawn when `copySeq > 0`.

Rendering never calls `DocumentNumberService` — that is `BR-001-27`, and the test for
`AC-001-21` asserts the sequence value is unchanged by a render.

### 5.5 Break-glass recovery

The code is printed once at `/v1/setup` and never retrievable again; it is stored as
`sha256(code + pepper)`. The runbook command runs **on the host** with database access:

```
pnpm admin:recover --email <operator email> --code <recovery code> --reason "<why>"
```

It verifies the hash, sets a temporary password the operator must change at next
sign-in, clears lockout rows for that account, reactivates a deactivated last admin,
revokes all sessions, marks the code used, and writes one `audit_log` row with
`action = 'recovery'`. It never updates or deletes an existing audit row (`AC-001-19`).
A used code cannot be reused; with a working admin session the code can be rotated from
`POST /v1/organisation/recovery-code`, audited the same way.

### 5.6 Rules that cannot be enforced in one place

- `BR-001-12` needs the resolver (per request) *and* session rotation on role change; a
  stale tab still shows old buttons, so the frontend re-reads `/v1/auth/session` after
  every 401.
- `BR-001-23` is count-then-act, so it is only correct inside one transaction: the update
  locks the `user_role` rows and the count is taken after the lock. The test deactivates
  two of two admins concurrently and asserts exactly one succeeds.
- `BR-001-15` spans decorator, DTO and logger; the test asserts the **rendered log line**,
  not the decorator.

## 6. Validation & error codes

| Code | HTTP | Meaning | Shared enum entry |
|---|---|---|---|
| `VALIDATION_FAILED` | 400 | Schema violation; `details[]` names the field paths | `errorCodes.validationFailed` |
| `AUTH_INVALID_CREDENTIALS` | 401 | Wrong email or password — deliberately indistinguishable | `errorCodes.authInvalidCredentials` |
| `AUTH_SESSION_EXPIRED` | 401 | No session, idle timeout, absolute expiry, or revoked | `errorCodes.authSessionExpired` |
| `AUTH_ACCOUNT_LOCKED` | 423 | Rate-limit lockout active; `details[0].retryAfterSeconds` | `errorCodes.authAccountLocked` |
| `AUTH_ACCOUNT_DEACTIVATED` | 403 | Correct password, deactivated account | `errorCodes.authAccountDeactivated` |
| `AUTH_INVITATION_INVALID` | 410 | Unknown, consumed, superseded or expired invitation | `errorCodes.authInvitationInvalid` |
| `AUTH_TOKEN_INVALID` | 410 | Reset token unknown or already used | `errorCodes.authTokenInvalid` |
| `AUTH_PASSWORD_TOO_WEAK` | 422 | Under 12 code points, or a known-weak value | `errorCodes.authPasswordTooWeak` |
| `AUTH_EMAIL_TAKEN` | 409 | Email already used in this organisation (`AC-001-22`) | `errorCodes.authEmailTaken` |
| `PERSON_ACCOUNT_EXISTS` | 409 | Person already holds an active account (`AC-001-23`) | `errorCodes.personAccountExists` |
| `LAST_ADMIN_PROTECTED` | 409 | Deactivating or demoting the last admin (`AC-001-18`) | `errorCodes.lastAdminProtected` |
| `FORBIDDEN` | 403 | Authenticated, permission missing | `errorCodes.forbidden` |
| `NOT_FOUND` | 404 | Missing **or** in another organisation — indistinguishable by design | `errorCodes.notFound` |
| `ORG_FIELD_FROZEN` | 409 | Currency or financial-year start already frozen (`BR-001-01`) | `errorCodes.orgFieldFrozen` |
| `ORG_ALREADY_SET_UP` | 409 | `/v1/setup` called after setup completed | `errorCodes.orgAlreadySetUp` |
| `MONEY_OVERFLOW` | 422 | Above `2_147_483_647` minor units (`AC-001-12`) | `errorCodes.moneyOverflow` |
| `MONEY_CURRENCY_MISMATCH` | 422 | Two currencies in one operation | `errorCodes.moneyCurrencyMismatch` |
| `IDEMPOTENCY_KEY_REQUIRED` | 422 | Money-mutating route without the header (`BR-001-19`) | `errorCodes.idempotencyKeyRequired` |
| `IDEMPOTENCY_KEY_CONFLICT` | 409 | Same key, different body (`BR-001-20`) | `errorCodes.idempotencyKeyConflict` |
| `DOCUMENT_TYPE_UNKNOWN` | 404 | No active template or no registered provider | `errorCodes.documentTypeUnknown` |
| `DOCUMENT_NUMBER_UNKNOWN` | 404 | No artefact for that number in this organisation | `errorCodes.documentNumberUnknown` |
| `TRANSITION_NOT_ALLOWED` | 409 | Illegal state transition (§3) | `errorCodes.transitionNotAllowed` |
| `RATE_LIMITED` | 429 | Generic route limiter | `errorCodes.rateLimited` |
| `INTERNAL` | 500 | Unexpected; carries `requestId`, never a stack trace | `errorCodes.internal` |

## 7. Ledger postings produced

**None.** 001 creates no journal tables and posts nothing — the chart of accounts and
`LedgerService` arrive with 003 (spec §8, ADR-002).

What 001 hands to 003 is the contract, written down here so 003 cannot invent a second one:

```ts
// packages/shared/src/ledger.ts — types only in 001, implementation in 003
export interface LedgerPosting {
  readonly sourceModule: string;       // 'retail' | 'membership' | 'events' | 'finance'
  readonly sourceEntityId: string;     // the document that caused it
  readonly occurredAt: Date;           // from ClubClock, never new Date()
  readonly documentNumber?: string;    // allocated via DocumentNumberService
  readonly lines: ReadonlyArray<{
    readonly accountCode: string;      // from the seeded chart of accounts
    readonly direction: 'debit' | 'credit';
    readonly amount: Money;            // never a raw number
  }>;
}
```

Uniqueness rule for 003: one `journal_entry` per `(org_id, source_module, source_entity_id)`,
enforced by a unique index. That is what makes a retried posting idempotent, and it is why
001's idempotency record is not enough on its own.

## 8. Migrations

Forward-only, never edited after merge. Seeds live inside their migration, so a fresh
database and an upgraded one end in the same state.

| Migration | Purpose | Seed | Reversible? |
|---|---|---|---|
| `0001_organisation_person` | `organization`, `organization_setting`, `person`, `contact_point` | — | yes (empty tables) |
| `0002_identity` | `user_account`, `session`, `invitation`, `password_reset_token`, `sign_in_attempt` | — | yes |
| `0003_rbac` | `role`, `permission`, `role_permission`, `user_role` | 7 roles, 17 permissions, matrix v0.3 | yes (seed re-insertable) |
| `0004_audit_idempotency` | `audit_log`, `idempotency_record` | — | yes |
| `0005_documents` | `document_sequence`, `document_template`, `rendered_document` | `ORG` template v1 **active**; `RCP`,`INV`,`CRN`,`SUB`,`EXP` v1 **inactive** | yes |
| `0006_runtime_role_and_rls` | runtime DB role, grants, `ENABLE`+`FORCE ROW LEVEL SECURITY` and one policy per tenant table, `REVOKE UPDATE, DELETE` on `audit_log` and `rendered_document` | policy per table | **no** — grant DDL is re-applied, not rolled back |
| `0007_partial_indexes` | `lower(email)` unique, one-active-account-per-person, one-primary-contact-per-type | — | yes |

`0006` is the one migration a rollback cannot undo: reverting it means a hand-written
`0006_revert` under incident conditions. It therefore ships with `pnpm verify:rls`, which
fails loudly if a policy or grant is missing.

Directories are named `NNNN_name`, and Prisma prefixes the UTC timestamp it created them at
(`20261208125819_0001_organisation_person`), so the on-disk sort order is the order of the
table above and `migrate dev` keeps its own bookkeeping without a rename after every change.
Applying them is `pnpm db:migrate` against the development database, and
`pnpm db:test:migrate` against the disposable one — after `pnpm db:test:reset`, which is
what turns "the reset is clean" into something a machine checks rather than a claim.

## 9. Test plan

- **Unit** (Vitest, backend `src/**/*.spec.ts`, `packages/shared`) — one per business
  rule, with hand-computed figures where a number is involved (Article 10).
- **Integration** (Vitest + Supertest against a disposable Postgres from
  `docker compose --profile test`) — API + Prisma + RLS + transactions. The Vitest config
  keeps `unit` and `integration` as separate projects, so no unit test needs Docker, and
  the integration project's `globalSetup` refuses to run unless `TEST_DATABASE_URL` names
  `chess_guruz_test` (`T-001-05a`). The development database differs from the test one by
  a port and a name; a suite that empties tables and a copy-paste slip between the two is
  how a volunteer loses a season of records.
- **E2E** (Playwright) — only journeys that move money or stock; 001 has none, so the
  Playwright suite here covers sign-in, setup, person creation and document rendering,
  which are the seams every money journey will later pass through.
- **Solo-operator smoke test** — `pnpm smoke:solo`, one account, no approval step
  (Article 16).
- **Permission matrix test** — every route × every role, allow/deny asserted explicitly;
  fails when a route is unguarded (`route-coverage.spec.ts`).

| Rule / story | Test type | File |
|---|---|---|
| `BR-001-01` currency freeze, `AC-001-01` | Unit + integration | `organisation.service.spec.ts`, `organisation.e2e-spec.ts` |
| `BR-001-02` club clock boundaries | Unit (table-driven: 23:40 local, 29 Feb, year roll) | `club-clock.spec.ts` |
| `BR-001-03`, `BR-001-04`, `AC-001-06`, `AC-001-07` | Integration (two orgs, second DB role) | `tenancy.e2e-spec.ts` |
| `BR-001-05`, `BR-001-06`, `BR-001-28`, `AC-001-13`, `AC-001-23` | Unit + integration | `person.service.spec.ts`, `people.e2e-spec.ts` |
| `BR-001-07`, `AC-001-22` | Integration (case/whitespace variants) | `accounts.e2e-spec.ts` |
| `BR-001-08`, `BR-001-15`, `AC-001-15` | Unit + integration (captured log output) | `password.service.spec.ts`, `logging.redaction.spec.ts` |
| `BR-001-09`, `AC-001-04` | Unit (injected `ClubClock`) | `invitation.service.spec.ts` |
| `BR-001-10`, `AC-001-03` | Integration (five failures, sixth attempt) | `sign-in-throttle.spec.ts` |
| `BR-001-11`, `AC-001-14` | Integration | `accounts.e2e-spec.ts` |
| `BR-001-12`, `AC-001-02`, `AC-001-05` | Integration (role removed mid-session) | `permission-resolver.spec.ts` |
| `BR-001-13`, `BR-001-14` | Unit (registry coverage) + integration | `audit-coverage.spec.ts`, `audit.e2e-spec.ts` |
| `BR-001-16`, `AC-001-12` | Unit (boundary `2 147 483 647` / `…648`) | `money.spec.ts` |
| `BR-001-17`, `BR-001-18`, `AC-001-11`, `AC-001-21` | Integration (concurrent writers, forced rollback) | `document-number.service.spec.ts` |
| `BR-001-19`–`BR-001-21`, `AC-001-09`, `AC-001-10` | Integration (replay, conflicting replay, expiry sweep) | `idempotency.e2e-spec.ts` |
| `BR-001-22`, `BR-001-23`, `AC-001-17`, `AC-001-18` | Integration (+ `pnpm smoke:solo`) | `last-admin.spec.ts`, `smoke/solo-operator.spec.ts` |
| `BR-001-24`, `AC-001-19` | Integration (CLI invoked in-process) | `recovery.spec.ts` |
| `BR-001-25`–`BR-001-27`, `AC-001-20` | Integration (render twice, compare hashes) | `document-render.e2e-spec.ts` |
| `US-001-12`, `AC-001-16` | Script (restore drill, run in CI nightly) | `scripts/verify-restore.sh` |
| Permissions on every route | Matrix | `permission-matrix.e2e-spec.ts` |
| Money/DTO parity backend ↔ frontend | Type-level | `pnpm -w typecheck` |

Worked example that must appear verbatim in `money.spec.ts` (Article 10):

```
ceiling      = 2 147 483 647 minor units   (21 474 836.47 major)
accepted     = 2 147 483 647
rejected     = 2 147 483 648               -> MONEY_OVERFLOW
sum(1 073 741 824, 1 073 741 823)           = 2 147 483 647  (no overflow)
format(2147483, "USD")                      = "USD 21,474.83"
```

## 10. Rollout & rollback

**Host layout** (ADR-006). One VPS, Docker Compose with four services: `db`
(Postgres 16, volume `pgdata`), `api`, `web`, `proxy` (Caddy). Caddy routes `/api/*` to
`api` and everything else to `web` on a single domain, which is what makes the session
cookie same-site. `api` and `web` are built `FROM node:26-alpine`, so the runtime in
production is the same LTS line that `engines.node` demands.

The database half ships first (`T-001-03a`): `db` plus a tmpfs-backed `db-test` behind
the `test` profile, published on host ports 5433 and 5434 rather than 5432, because a
development machine that already runs Postgres is not a reason to work around the
compose file. `api`, `web` and `proxy` follow in `T-001-03b`, once there is an
application to put in them — a container whose only job is to answer a `/healthz` nobody
has written yet is a placeholder pretending to be a deliverable.

**Deployment order.** `pnpm -w build` → `migrate deploy` → restart `api` → restart `web`.
Migrations must be backward-compatible for one deploy cycle: the old process must still
work against the new schema, because there is a window where both run.

**Environment.** `DATABASE_URL` (runtime role), `MIGRATE_DATABASE_URL` (owner role),
`RECOVERY_CODE_PEPPER`, `SESSION_COOKIE_SECRET` (independent of the session table so a
cookie can be invalidated host-wide), `PUBLIC_ORIGIN`, `MAIL_FROM`, `SMTP_URL`,
`SESSION_IDLE_MINUTES=480`, `SESSION_ABSOLUTE_DAYS=30`, `IDEMPOTENCY_TTL_DAYS=7`,
`INVITATION_TTL_HOURS=72`, and `TEST_DATABASE_URL` — the disposable database on port 5434,
read only by the test harness, which refuses any database not named `chess_guruz_test`.
`.env.example` carries every key with a fake value.

**Backups.** Nightly `pg_dump --format=custom` at 02:00 club time, gzipped, kept 14 days
on-host and copied off-host immediately. A restore drill (`pnpm verify:restore`) runs
against a scratch database in CI nightly, because an untested backup is a rumour.

**Feature flags.** One: `document_template.is_active`. `ORG` is active; the other five
types stay inactive until their feature ships, so `/v1/documents/:number` cannot serve a
half-built receipt template.

**Rollback.** Application: redeploy the previous image tag (no schema change is reversed).
Migration `0006` is not reversible by rollback — recovering means restoring the nightly
dump and replaying nothing, or re-running `0006` forward. Data: restore from the previous
night's dump, accepted loss window ≤ 24 hours, written in the runbook rather than
discovered during an incident.

## 11. Risks & out-of-plan items

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Session-per-request DB lookup plus one transaction per mutating request is slower than a token-only design | Low | Low | Club volume is tens of requests per minute; measured in `perf/`. If it ever matters, the fix is an index, not an architecture change |
| RLS and the Prisma extension disagree, so one path leaks another organisation's row | Low | Severe | `tenancy.e2e-spec.ts` runs every endpoint as org A against org B data; `pnpm verify:rls` asserts a policy exists on every tenant table |
| `pdfkit` mishandles a non-Latin club name or a currency symbol | Medium | Medium | Fonts are vendored with full Unicode coverage; a test renders `Ünïcode Člub` and `R 1 234,56` and asserts the glyphs are present |
| The recovery code is lost, and the admin is also locked out | Low | Severe | Code printed at setup with instructions to store it in the club's password manager; rotating it is a permitted, audited action; the runbook's last resort is a documented direct-DB procedure performed by a maintainer |
| Time-dependent tests (`AC-001-01`, `AC-001-03`, `AC-001-04`) flake in CI | Medium | Low | `ClubClock` is injected everywhere; tests pass a fixed clock, only `club-clock.spec.ts` uses real time |
| `@node-rs/argon2` has no prebuilt binary for the target Node version | Low | Medium | Pinned **Node 26 LTS "Lithium"** (`>=26.0.0 <27.0.0`) in `.nvmrc`, `engines.node` and the Docker base image; prebuilt binaries for `@node-rs/argon2` and the Prisma query engines verified in `T-001-02` before the first commit that depends on them; fallback (build from source with a pinned toolchain) documented in the runbook. *Amended 2026-12-08: was Node 20, which reached end-of-life on 2026-04-30 — following the original pin would have built on an unpatched runtime. Raised to Node 26 the same day, on the schedule published in `nodejs/Release`: the current LTS line (LTS 2026-10-28, maintenance from 2027-10-20, end-of-life 2029-04-30), so it cannot reach end-of-life inside this project's horizon, and it is the version the development machine already runs — the pin removes a drift instead of documenting one. That machine sits on 26.13.1 against a current 26.14.0: one patch behind the active LTS line is accepted, a major mismatch is refused by `engine-strict`. No version manager is installed locally, so `node -v` is not yet driven by `.nvmrc`; CI and the Docker image remain the authoritative runtime. `corepack` is unbundled from Node 26, so pnpm comes from npm plus `packageManager`* |
| Single host is a single point of failure (disk, provider outage) | Medium | High | Accepted for MVP and recorded in ADR-006: nightly off-host dump, restore drill, and a stated recovery objective of one working day |
| Someone "helpfully" adds a second money total in 003 instead of using `LedgerService` | Medium | Severe | ADR-002 and plan §7 fix the contract; the module-boundary lint forbids importing `journal*` outside `finance` |
| Scope creep: receipts, stock or memberships creeping into 001 | Medium | Medium | Spec §3 out-of-scope list and this plan's §11 rule below |
| Frontend needs a second permission source of truth | Low | Medium | Permissions come from `/v1/auth/session` only; no copy of the matrix in the frontend |

**Out-of-plan items rule.** Anything discovered during implementation that is not already
covered by `US-001-*`/`BR-001-*` becomes a **new feature folder** in `specs/README.md` — it
is never absorbed silently into this plan. One candidate is parked where it belongs:
offline event-desk behaviour (`OQ-001-05`) in 010. Age capture is **not** parked anywhere:
it is excluded from MVP (`OQ-001-07`, ADR-007), so a future need for a numeric age creates
a feature folder and pays for itself there.

