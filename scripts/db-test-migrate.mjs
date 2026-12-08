#!/usr/bin/env node
/**
 * Applies the committed migrations to the disposable integration database
 * (plan.md §9, T-001-05).
 *
 *   pnpm db:test:migrate
 *
 * `prisma migrate deploy` takes its connection from `MIGRATE_DATABASE_URL`
 * (backend/prisma.config.ts), so pointing migrations at port 5434 means replacing that
 * one variable for one child process. Doing it here rather than in a shell keeps the
 * command identical on Windows, Linux and CI — an inline `VAR=value cmd` prefix is not a
 * thing in PowerShell, and a documented workaround nobody types correctly is worse than a
 * script.
 *
 * The destructive half lives in `db-test-reset.mjs`, which drops and recreates the
 * database by name inside the container and therefore cannot hit the wrong one. This
 * script only applies forward migrations; the check below is a guard against confusing
 * output, not against data loss.
 */
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATABASE = 'chess_guruz_test';

function fail(message) {
  process.stderr.write(`${message}\n`);
  process.exit(1);
}

// A developer's URL lives in `.env`; CI exports the variable instead. Node does not
// overwrite a variable that is already set, so the job wins over the file.
try {
  process.loadEnvFile(join(repoRoot, '.env'));
} catch {
  // No file, no problem: the variable is checked immediately below.
}

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  fail(
    'TEST_DATABASE_URL is not set. Copy .env.example to .env at the repository root, then ' +
      'run `pnpm db:test:reset && pnpm db:test:migrate`.',
  );
}

const target = new URL(connectionString);
const databaseName = decodeURIComponent(target.pathname.replace(/^\//, ''));
if (databaseName !== DATABASE) {
  fail(
    `TEST_DATABASE_URL points at database "${databaseName}"; migrations for tests run ` +
      `only against "${DATABASE}".`,
  );
}

const startedAt = process.hrtime.bigint();
const result = spawnSync(
  'pnpm --filter @chess-guruz/backend exec prisma migrate deploy',
  {
    cwd: repoRoot,
    env: { ...process.env, MIGRATE_DATABASE_URL: connectionString },
    shell: true,
    stdio: 'inherit',
  },
);

if (result.error) {
  fail(result.error.message);
}
if (result.status !== 0) {
  fail(
    `migrate deploy failed against ${databaseName} (exit ${result.status ?? 'unknown'})`,
  );
}

const elapsedMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
// Host and database only: the connection string carries a password, and a password in a
// terminal transcript is a password in a screenshot.
process.stdout.write(
  `migrations applied to ${databaseName} on ${target.host} in ${(elapsedMs / 1000).toFixed(1)} s\n`,
);
