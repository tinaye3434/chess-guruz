#!/usr/bin/env node
/**
 * Proves the workspace scaffold satisfies every "done when" clause of T-001-02
 * (specs/001-platform-foundation/tasks.md) without a human reading the config.
 *
 *   pnpm verify:scaffold
 *
 * It checks that the running Node major equals the `.nvmrc` major, that
 * `engines.node` admits it, that `engine-strict=true` really refuses an install
 * under a mismatched major, that ESLint rejects `new Date()` under
 * `backend/src/**` but not inside `club-clock.ts`, and that `.env.example`
 * carries every key from plan.md §10.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (relativePath) => readFileSync(join(repoRoot, relativePath), 'utf8');

/** Every key the application reads (plan.md §10). Kept in sync by this check. */
const REQUIRED_ENV_KEYS = [
  'DATABASE_URL',
  'MIGRATE_DATABASE_URL',
  'RECOVERY_CODE_PEPPER',
  'SESSION_COOKIE_SECRET',
  'PUBLIC_ORIGIN',
  'MAIL_FROM',
  'SMTP_URL',
  'SESSION_IDLE_MINUTES',
  'SESSION_ABSOLUTE_DAYS',
  'IDEMPOTENCY_TTL_DAYS',
  'INVITATION_TTL_HOURS',
  'TEST_DATABASE_URL',
];

const results = [];
const check = (claim, passed, detail) => results.push({ claim, passed, detail });

const majorOf = (version) => Number.parseInt(version.replace(/^v/, '').split('.')[0], 10);

const compareVersions = (left, right) => {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let index = 0; index < 3; index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference !== 0) return difference;
  }
  return 0;
};

/** Enough of a semver range for the shapes an `engines` field actually uses. */
const satisfies = (version, range) =>
  range
    .split(' ')
    .filter(Boolean)
    .every((clause) => {
      const [, operator = '=', bound] = /^(>=|<=|>|<|=)?(.+)$/.exec(clause.trim()) ?? [];
      const comparison = compareVersions(version, bound ?? '0.0.0');
      if (operator === '>=') return comparison >= 0;
      if (operator === '>') return comparison > 0;
      if (operator === '<=') return comparison <= 0;
      if (operator === '<') return comparison < 0;
      return comparison === 0;
    });

function checkNodePin() {
  const runningVersion = process.versions.node;
  const nvmrcVersion = read('.nvmrc').trim();
  check(
    '`node -v` major equals the `.nvmrc` major',
    majorOf(runningVersion) === majorOf(nvmrcVersion),
    `running v${runningVersion} against .nvmrc ${nvmrcVersion}`,
  );

  const manifest = JSON.parse(read('package.json'));
  check(
    '`engines.node` admits the running Node',
    satisfies(runningVersion, manifest.engines?.node ?? ''),
    `engines.node "${manifest.engines?.node}" against v${runningVersion}`,
  );

  check(
    '`packageManager` pins a pnpm major explicitly',
    /^pnpm@\d+\.\d+\.\d+$/.test(manifest.packageManager ?? ''),
    `packageManager "${manifest.packageManager}"`,
  );

  check(
    '`.npmrc` sets engine-strict=true',
    /^engine-strict=true$/m.test(read('.npmrc')),
    'a missing or false value turns the Node pin into documentation',
  );
}

// Runs ESLint through its CLI entry point so the result does not depend on a
// shell, a pnpm shim or `$PATH`.
function lintFile(relativePath) {
  const result = spawnSync(
    process.execPath,
    [join(repoRoot, 'node_modules', 'eslint', 'bin', 'eslint.js'), relativePath],
    { cwd: repoRoot, encoding: 'utf8' },
  );
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

function checkLintBans() {
  const probe = 'backend/src/__probe-ban.ts';
  const clubClockProbe = 'backend/src/club-clock.ts';

  try {
    writeFileSync(
      join(repoRoot, probe),
      'export const stampedAt = (): Date => new Date();\n',
    );
    const rejected = lintFile(probe);
    check(
      '`new Date()` under backend/src/** fails ESLint',
      rejected.status !== 0 && rejected.output.includes('no-restricted-syntax'),
      rejected.status !== 0
        ? 'refused with no-restricted-syntax'
        : 'accepted — the ban is dead',
    );

    writeFileSync(
      join(repoRoot, clubClockProbe),
      'export const now = (): Date => new Date();\n',
    );
    const allowed = lintFile(clubClockProbe);
    check(
      'the same code inside `club-clock.ts` passes ESLint',
      allowed.status === 0,
      allowed.status === 0
        ? 'allowed, as the single clock exception'
        : allowed.output.trim(),
    );
  } finally {
    rmSync(join(repoRoot, probe), { force: true });
    rmSync(join(repoRoot, clubClockProbe), { force: true });
  }
}

function checkEnvExample() {
  const declaredKeys = read('.env.example')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'))
    .map((line) => line.split('=')[0]);

  const missing = REQUIRED_ENV_KEYS.filter((key) => !declaredKeys.includes(key));
  const extra = declaredKeys.filter((key) => !REQUIRED_ENV_KEYS.includes(key));
  const consistent = missing.length === 0 && extra.length === 0;

  check(
    '`.env.example` declares exactly the keys in plan.md §10',
    consistent,
    consistent
      ? `${declaredKeys.length} keys`
      : `missing [${missing.join(', ')}], unexpected [${extra.join(', ')}]`,
  );
}

// The claim is about `engine-strict=true`, so the only honest test is an install
// that should be refused. It runs in a throwaway directory outside the workspace,
// which also proves the refusal is not a side effect of this repository's state.
function checkEngineStrictRefuses() {
  const probeDirectory = mkdtempSync(join(tmpdir(), 'chess-guruz-engine-probe-'));
  try {
    const manifest = {
      name: 'engine-probe',
      version: '0.0.0',
      engines: { node: '>=99.0.0 <100.0.0' },
    };
    writeFileSync(
      join(probeDirectory, 'package.json'),
      `${JSON.stringify(manifest, null, 2)}\n`,
    );
    writeFileSync(join(probeDirectory, '.npmrc'), 'engine-strict=true\n');

    const result = spawnSync('pnpm', ['install', '--lockfile-only'], {
      cwd: probeDirectory,
      encoding: 'utf8',
      shell: true,
    });
    const output = `${result.stdout}${result.stderr}`;
    const refused = result.status !== 0 && output.includes('ERR_PNPM_UNSUPPORTED_ENGINE');

    check(
      'a mismatched Node major refuses to install (engine-strict)',
      refused,
      refused ? 'refused with ERR_PNPM_UNSUPPORTED_ENGINE' : 'install succeeded',
    );
  } finally {
    rmSync(probeDirectory, { recursive: true, force: true });
  }
}

checkNodePin();
checkLintBans();
checkEnvExample();
checkEngineStrictRefuses();

for (const { claim, passed, detail } of results) {
  process.stdout.write(`${passed ? 'ok   ' : 'FAIL '} ${claim}\n`);
  process.stdout.write(`      ${detail}\n`);
}

const failures = results.filter((result) => !result.passed);
process.stdout.write(
  `\n${results.length - failures.length}/${results.length} claims hold (T-001-02)\n`,
);
process.exit(failures.length === 0 ? 0 : 1);
