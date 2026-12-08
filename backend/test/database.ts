// The integration harness's single connection point. Every integration test opens its
// connection here, so the guard below cannot be bypassed by a test that builds its own
// client straight from `process.env`.
import { fileURLToPath } from 'node:url';

import { Client } from 'pg';

/** The one database integration tests may touch (`compose.yaml`, service `db-test`). */
export const TEST_DATABASE_NAME = 'chess_guruz_test';

/** Thrown, never `process.exit`: a harness that kills the runner reports nothing. */
export class TestDatabaseError extends Error {
  override name = 'TestDatabaseError';
}

/**
 * The repository-root `.env`, if the operator has copied it from `.env.example`.
 * Absent is normal in CI, where the variables are set on the job instead; Node's
 * loader does not overwrite a variable that is already set, so the job wins.
 */
export function loadRootEnvFile(): void {
  try {
    process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch {
    // No file: the caller reports the missing variable itself, with a fix.
  }
}

export function databaseName(connectionString: string): string {
  return decodeURIComponent(new URL(connectionString).pathname.replace(/^\//, ''));
}

/**
 * `DATABASE_URL` and `TEST_DATABASE_URL` differ only by port and database name, so a
 * copy-paste slip would point destructive tests at the data the operator is actually
 * using. The name is checked, not the port: the name is what the reset script creates.
 */
export function assertTestDatabase(connectionString: string | undefined): string {
  if (connectionString === undefined || connectionString.trim() === '') {
    throw new TestDatabaseError(
      'TEST_DATABASE_URL is not set. Copy .env.example to .env at the repository root, then run `pnpm db:test:reset`.',
    );
  }
  const name = databaseName(connectionString);
  if (name !== TEST_DATABASE_NAME) {
    throw new TestDatabaseError(
      `TEST_DATABASE_URL points at database "${name}"; integration tests run only against "${TEST_DATABASE_NAME}". Start it with \`pnpm db:test:reset\`.`,
    );
  }
  return connectionString;
}

/** Only `TEST_DATABASE_URL` is ever read here — never the runtime or the migrate URL. */
export function testDatabaseUrl(): string {
  loadRootEnvFile();
  return assertTestDatabase(process.env['TEST_DATABASE_URL']);
}

export async function connectToTestDatabase(): Promise<Client> {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  return client;
}
