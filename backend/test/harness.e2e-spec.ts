import { describe, expect, it } from 'vitest';

import {
  assertTestDatabase,
  connectToTestDatabase,
  databaseName,
  TEST_DATABASE_NAME,
  TestDatabaseError,
} from './database.js';

const DEVELOPMENT_DATABASE =
  'postgresql://chess_guruz_app:change-me@127.0.0.1:5433/chess_guruz';

describe('integration harness', () => {
  it('reaches the disposable database, not the development one', async () => {
    const client = await connectToTestDatabase();
    try {
      const { rows } = await client.query<{ name: string }>(
        'select current_database() as name',
      );
      // The port is the only thing separating the two databases, so the name is what
      // proves the reset script and this connection agree on which one is disposable.
      expect(rows[0]?.name).toBe(TEST_DATABASE_NAME);
    } finally {
      await client.end();
    }
  });

  it('refuses a URL that names any other database', () => {
    expect(() => assertTestDatabase(DEVELOPMENT_DATABASE)).toThrow(TestDatabaseError);
    expect(() => assertTestDatabase(DEVELOPMENT_DATABASE)).toThrow(/chess_guruz_test/);
  });

  it('refuses to run with the variable unset', () => {
    expect(() => assertTestDatabase(undefined)).toThrow(/TEST_DATABASE_URL is not set/);
    expect(() => assertTestDatabase('   ')).toThrow(TestDatabaseError);
  });

  it('reads the database name out of a connection string', () => {
    expect(databaseName('postgresql://u:p@127.0.0.1:5434/chess_guruz_test')).toBe(
      'chess_guruz_test',
    );
  });
});
