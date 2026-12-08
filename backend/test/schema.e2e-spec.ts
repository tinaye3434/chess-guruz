import type { QueryResultRow } from 'pg';
import { describe, expect, it } from 'vitest';

import { connectToTestDatabase } from './database.js';

/**
 * Schema assertions read `information_schema` and `pg_enum` directly rather than going
 * through a generated Prisma client: the migration is what T-001-05 delivers, and a test
 * that needs the client would be testing the client instead.
 */
async function rows<T extends QueryResultRow>(sql: string): Promise<T[]> {
  const client = await connectToTestDatabase();
  try {
    const result = await client.query<T>(sql);
    return result.rows;
  } finally {
    await client.end();
  }
}

describe('migration 0001_organisation_person', () => {
  it('has been applied to this database', async () => {
    const [table] = await rows<{ name: string | null }>(
      "select to_regclass('public.person')::text as name",
    );
    expect(
      table?.name,
      'the disposable database has no schema yet: run `pnpm db:test:reset && pnpm db:test:migrate`',
    ).toBe('person');
  });

  it('stores no date of birth, and no age under another name', async () => {
    const columns = await rows<{ column_name: string }>(
      "select column_name from information_schema.columns where table_schema = 'public' and table_name = 'person'",
    );
    const names = columns.map((column) => column.column_name);
    // The positive assertion first: without it, a missing table would satisfy the
    // negative one and the test would pass for the wrong reason.
    expect(names).toContain('first_name');
    expect(names.filter((name) => /birth|dob|age/i.test(name))).toEqual([]);
  });

  it('offers exactly email and phone as contact point types', async () => {
    const values = await rows<{ enumlabel: string }>(
      `select e.enumlabel
         from pg_enum e
         join pg_type t on t.oid = e.enumtypid
        where t.typname = 'contact_point_type'
        order by e.enumsortorder`,
    );
    // ADR-008 resolved OQ-002-03: no postal address. This is the assertion that fails if a
    // later migration re-adds an address value without a decision behind it.
    expect(values.map((value) => value.enumlabel)).toEqual(['email', 'phone']);
  });

  it('scopes every tenant table by a non-null org_id and leaves the tenant root unscoped', async () => {
    const columns = await rows<{ table_name: string; is_nullable: string }>(
      `select table_name, is_nullable
         from information_schema.columns
        where table_schema = 'public' and column_name = 'org_id'`,
    );
    // organization is the tenant, so it is the one table in 0001 without org_id (Article 15).
    expect(columns.map((column) => column.table_name).sort()).toEqual([
      'contact_point',
      'organization_setting',
      'person',
    ]);
    expect(columns.filter((column) => column.is_nullable !== 'NO')).toEqual([]);
  });

  it('records the migration as finished, not half-applied', async () => {
    const applied = await rows<{ migration_name: string }>(
      'select migration_name from _prisma_migrations where finished_at is not null and rolled_back_at is null',
    );
    expect(
      applied.some((row) => row.migration_name.endsWith('_0001_organisation_person')),
    ).toBe(true);
  });
});
