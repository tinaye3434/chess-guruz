// Flat ESLint config. The bans below are not style opinions: Articles 2 and 13 of
// docs/constitution.md are only enforced if a tool refuses the code, so
// decision 14 of specs/001-platform-foundation/plan.md §1 fixes them here.
import js from '@eslint/js';
import prettier from 'eslint-config-prettier/flat';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** The one module allowed to read the wall clock (plan.md §1 decision 14). */
const CLUB_CLOCK_FILES = ['backend/src/club-clock.ts', 'backend/src/**/club-clock.ts'];

const ARTICLE_13 = [
  {
    selector: "NewExpression[callee.name='Date']",
    message:
      'Article 13: do not construct dates outside ClubClock. Inject ClubClock and call now()/clubDate() so the organisation timezone and the test clock are honoured (T-001-13).',
  },
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='now']",
    message:
      'Article 13: do not read the wall clock outside ClubClock. Inject ClubClock and call now() (T-001-13).',
  },
  {
    selector: "CallExpression[callee.object.name='Date'][callee.property.name='parse']",
    message:
      'Article 13: do not parse timestamps outside ClubClock. An unqualified date string has no timezone, which is the bug BR-001-02 exists to prevent.',
  },
];

const ARTICLE_2 = [
  {
    selector: "NewExpression[callee.name='Decimal']",
    message:
      'Article 2: money is an integer count of minor units. Use the Money value object from @chess-guruz/shared (T-001-12), never a decimal type.',
  },
];

const RESTRICTED_IMPORTS = {
  paths: [
    {
      name: 'decimal.js',
      message: 'Article 2: money is integer minor units via Money. No decimal library.',
    },
    {
      name: 'bignumber.js',
      message: 'Article 2: money is integer minor units via Money. No decimal library.',
    },
    {
      name: 'big.js',
      message: 'Article 2: money is integer minor units via Money. No decimal library.',
    },
  ],
  patterns: [
    {
      group: ['**/prisma/runtime/library', '@prisma/client/runtime/*'],
      message:
        'Import from @prisma/client, not its runtime internals; the extension points we need are in the public surface (ADR-003).',
    },
  ],
};

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/build/**',
      '**/coverage/**',
      '**/*.tsbuildinfo',
      'docs/**',
      'specs/**',
      'tmp/**',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    languageOptions: {
      ecmaVersion: 2024,
      sourceType: 'module',
      globals: { ...globals.node },
    },
  },
  {
    // TypeScript resolves identifiers itself; `no-undef` only reports false
    // positives on type-only names.
    files: ['**/*.ts', '**/*.tsx', '**/*.mts', '**/*.cts'],
    rules: { 'no-undef': 'off' },
  },
  {
    // Applied to backend sources only: the frontend may format a date for display
    // from a value the API supplied, and ClubClock lives in the backend.
    files: ['backend/src/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...ARTICLE_13, ...ARTICLE_2],
      'no-restricted-imports': ['error', RESTRICTED_IMPORTS],
    },
  },
  {
    // ClubClock is the single exception for the clock, and only for the clock:
    // Article 2 still applies inside it.
    files: CLUB_CLOCK_FILES,
    rules: {
      'no-restricted-syntax': ['error', ...ARTICLE_2],
    },
  },
  prettier,
);
