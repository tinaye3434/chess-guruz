# ADR-006 — One host, Docker Compose, and backups we have actually restored

| Field | Value |
|---|---|
| Status | accepted |
| Date | 2026-12-08 |
| Deciders | Club operator · maintainers |
| Amends | — (resolves `OQ-001-01`; constrains Constitution Article 9) |
| Supersedes | — |

## Context

`OQ-001-01` asked where this runs. The answer has to satisfy three real constraints:

- **One operator, no operations team.** Whatever is chosen must be diagnosable by the person
  who runs the club, on a bad evening, without a second engineer.
- **Article 9** allows no new infrastructure component without an ADR — no broker, no cache,
  no second datastore, no microservices.
- **Article 16** requires the whole system to be restorable by one person following a written
  runbook, with a documented path back in when the only administrator is locked out.

The tempting options are managed Postgres plus a PaaS for the app (nice until you must debug
a connection or a bill), or a container orchestrator (nice until the person who wrote the
manifests leaves). The club's data volume is tiny: thousands of members, tens of thousands
of journal lines per year, one document PDF per payment. A single small VPS carries that
comfortably.

## Decision

1. **One VPS** (2 vCPU, 4 GB RAM, 80 GB SSD is ample) running **Docker Compose** with four
   services: `db` (PostgreSQL 16, named volume `pgdata`), `api` (NestJS), `web` (Next.js
   standalone), `proxy` (Caddy with automatic TLS).
2. **One domain, one origin.** Caddy serves the frontend at `/` and proxies `/api/*` to the
   API. There is no `api.club.org` subdomain, because a single origin is what makes the
   session cookie same-site and removes a whole class of CSRF and CORS bugs.
3. **PostgreSQL is the only datastore.** Sessions, idempotency records, audit rows and
   rendered PDFs (`bytea`) all live in it. No Redis, no message broker, no object storage,
   no search engine. PDFs in the database are a few GB at most and make backup/restore one
   operation instead of two that can disagree.
4. **Backups:** a nightly `pg_dump --format=custom`, gzipped, retained 14 days on a separate
   volume and copied off-host nightly. Restore is `pnpm verify:restore` against a scratch
   database, exercised in CI nightly and during every launch check — an untested backup is
   an opinion.
5. **Recovery objectives, stated:** RPO 24 hours (last night's dump), RTO one working day
   (rebuild the host from the runbook). Both are written in the runbook, not just here.
6. **Deploys** are `docker compose pull && docker compose up -d` on a tagged image, run by
   the operator from the runbook. No CI-driven deploys to production in MVP: a deploy the
   operator did not start is a deploy the operator cannot explain.
7. **Secrets** live in a `.env` file on the host with `600` permissions, backed up separately
   from the database dump (a dump is useless without `RECOVERY_CODE_PEPPER`).
8. **Out of scope by decision:** Kubernetes, Terraform, managed Postgres, CDN, multi-region,
   read replicas, PgBouncer. Each is revisitable with a new ADR if the club grows past one
   host — the compose files are ordinary enough to move.

## Consequences

Positive:

- One host means one place to look, one log stream, one backup, one bill (~USD 10–20/month).
- A volunteer can read `docker compose ps` and understand the system's health.
- PostgreSQL being the single store means a restore brings back *everything* — ledger,
  documents, sessions, audit — in one consistent snapshot.

Negative, accepted:

- **Single point of failure.** Disk loss or a provider outage takes the club offline until
  the restore completes. Accepted for MVP, mitigated by off-host dumps and a tested runbook.
- No zero-downtime deploys: a deployment is a short restart. Club traffic is not 24/7, so
  this is scheduled outside club nights.
- Storing PDFs in `bytea` makes database rows large-ish and dumps grow. Fine at this volume;
  the escape hatch is object storage plus a new ADR if it ever isn't.
- The operator must own TLS renewal only to the extent of *noticing* it failed — Caddy
  handles issuance, but nobody else will notice if 80/443 get blocked.
- Managed Postgres would give point-in-time recovery we do not have. We accept a 24-hour RPO
  in exchange for keeping the bill and the number of moving parts at zero-ish.

## Alternatives considered

| Alternative | Why rejected |
|---|---|
| Managed Postgres + Vercel/Railway for the app | Splits the system across two providers and two sets of logs; restore needs both; the cookie stops being same-site unless carefully configured |
| Kubernetes (k3s or managed) | Enormous operational surface for one container set and one operator |
| Serverless functions + managed DB | Cold starts and connection limits on a cash desk transaction; hard to run a long PDF render and a migration step |
| VPS with the app on bare metal (no Docker) | Drift between dev and prod; the runbook becomes a list of hand-installed packages |
| PDFs on disk / S3 instead of `bytea` | A second store to back up and keep in sync, for a volume of a few GB — violates "one restore" |
| Redis for sessions and idempotency | A cache layer Article 9 forbids without an ADR, and it makes revocation and audit harder, not easier |

## Links

- `docs/constitution.md` — Article 9, Article 12, Article 16
- `specs/001-platform-foundation/spec.md` — `OQ-001-01`, `US-001-12`, `BR-001-24`, `AC-001-16`, `AC-001-19`
- `specs/001-platform-foundation/plan.md` — §1 decision 5, §10 (rollout, backup, rollback)
- `docs/decisions/ADR-004-single-operator-operation.md` — why the recovery path matters
