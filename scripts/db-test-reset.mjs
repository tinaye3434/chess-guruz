#!/usr/bin/env node
/**
 * Recreates the disposable integration database (`db-test`, plan.md §9).
 *
 *   pnpm db:test:reset
 *
 * T-001-03a's done-when claims this finishes in under ten seconds. The script times
 * itself and fails if the *recreation* overruns that budget. Starting the container
 * is measured and reported separately, because pulling a 170 MB image and running
 * `initdb` is a one-time environment cost, not a property of the reset — a check that
 * fails on a cold CI runner is a check people learn to ignore.
 *
 * The database lives on tmpfs (compose.yaml), so nothing survives the container.
 * Dropping and recreating it is still cheaper than restarting the container, and it
 * works while a previous test run still holds a connection — hence `WITH (FORCE)`.
 */
import { spawnSync } from 'node:child_process';

const SERVICE = 'db-test';
const OWNER = 'chess_guruz_owner';
const DATABASE = 'chess_guruz_test';
const BUDGET_MS = 10_000;
const COMPOSE = ['compose', '--profile', 'test'];

const startedAt = process.hrtime.bigint();
const seconds = (ms) => `${(ms / 1000).toFixed(1)} s`;

function docker(args) {
  const result = spawnSync('docker', args, { encoding: 'utf8' });
  if (result.error) {
    process.stderr.write(`${result.error.message}\n`);
    process.exit(1);
  }
  if (result.status !== 0) {
    process.stderr.write(`${result.stdout ?? ''}${result.stderr ?? ''}\n`);
    process.exit(1);
  }
  return result.stdout ?? '';
}

// `--wait` blocks until the healthcheck passes, so the next step never races the
// init phase. Without it the first psql on a cold machine intermittently fails.
const wasRunning = docker([...COMPOSE, 'ps', '--status', 'running', '--services'])
  .split(/\r?\n/)
  .includes(SERVICE);

docker([...COMPOSE, 'up', '-d', '--wait', SERVICE]);
const readyAt = process.hrtime.bigint();

docker([
  ...COMPOSE,
  'exec',
  '-T',
  SERVICE,
  'psql',
  '-U',
  OWNER,
  '-d',
  'postgres',
  '-v',
  'ON_ERROR_STOP=1',
  '-c',
  `DROP DATABASE IF EXISTS ${DATABASE} WITH (FORCE)`,
  '-c',
  `CREATE DATABASE ${DATABASE} OWNER ${OWNER}`,
]);
const resetAt = process.hrtime.bigint();

// Empty means empty: one table left behind is how a suite starts passing for the
// wrong reason.
const tableCount = docker([
  ...COMPOSE,
  'exec',
  '-T',
  SERVICE,
  'psql',
  '-U',
  OWNER,
  '-d',
  DATABASE,
  '-tAc',
  "select count(*) from information_schema.tables where table_schema = 'public'",
]).trim();

const elapsedMs = Number((process.hrtime.bigint() - startedAt) / 1_000_000n);
const readyMs = Number((readyAt - startedAt) / 1_000_000n);
const resetMs = Number((resetAt - readyAt) / 1_000_000n);

process.stdout.write(
  `${SERVICE} ${wasRunning ? 'already up' : `started in ${seconds(readyMs)}`}, ` +
    `${DATABASE} recreated in ${seconds(resetMs)}, ` +
    `${tableCount} tables in \`public\`\n`,
);

if (tableCount !== '0') {
  process.stderr.write(`expected a fresh database, found ${tableCount} tables\n`);
  process.exit(1);
}

if (resetMs >= BUDGET_MS) {
  process.stderr.write(
    `recreation took ${seconds(resetMs)}, over the ${seconds(BUDGET_MS)} budget (T-001-03a)\n`,
  );
  process.exit(1);
}

process.stdout.write(
  `total ${seconds(elapsedMs)}, recreation inside the ${seconds(BUDGET_MS)} budget ` +
    '(T-001-03a)\n',
);
