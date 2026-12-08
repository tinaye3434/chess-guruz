// Two projects, not one config: unit tests must stay runnable with nothing started
// (docs/conventions.md §9), while integration tests need the disposable Postgres from
// `compose.yaml` and must fail when they cannot have it.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'unit',
          include: ['src/**/*.spec.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'integration',
          include: ['test/**/*.e2e-spec.ts'],
          environment: 'node',
          // Runs in the main process before any worker starts. Left to the test files, a
          // wrong `TEST_DATABASE_URL` would surface as a connection error inside whichever
          // file ran first, and a missing one as a count that looks like a pass.
          globalSetup: ['./test/global-setup.ts'],
          // One shared database. Two files emptying the same table in parallel produce
          // failures that look like rule violations.
          fileParallelism: false,
        },
      },
    ],
  },
});
