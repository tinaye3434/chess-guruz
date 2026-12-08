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

  it('scopes every table it creates by org_id, and leaves the tenant root unscoped', async () => {
    const columns = await rows<{ table_name: string; is_nullable: string }>(
      `select table_name, is_nullable
         from information_schema.columns
        where table_schema = 'public' and column_name = 'org_id'`,
    );
    // organization is the tenant, so it is the one table in 0001 without org_id (Article 15).
    // Scoped to the three tables of this migration: 0002 introduces the schema's single
    // nullable org_id, and the newest migration's test owns that invariant.
    const scoped = columns.filter((column) =>
      ['contact_point', 'organization_setting', 'person'].includes(column.table_name),
    );
    expect(scoped.map((column) => column.table_name).sort()).toEqual([
      'contact_point',
      'organization_setting',
      'person',
    ]);
    expect(scoped.filter((column) => column.is_nullable !== 'NO')).toEqual([]);
    expect(columns.map((column) => column.table_name)).not.toContain('organization');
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

describe('migration 0002_identity', () => {
  it('has created every identity table', async () => {
    // `to_regclass` is checked one name at a time so the failure message names the missing
    // table instead of printing one opaque null for five.
    for (const table of [
      'user_account',
      'session',
      'invitation',
      'password_reset_token',
      'sign_in_attempt',
    ]) {
      const [row] = await rows<{ name: string | null }>(
        `select to_regclass('public.${table}')::text as name`,
      );
      expect(
        row?.name,
        `${table} is missing: run \`pnpm db:test:reset && pnpm db:test:migrate\``,
      ).toBe(table);
    }
  });

  it('scopes every tenant table by a non-null org_id, except sign_in_attempt', async () => {
    const columns = await rows<{ table_name: string; is_nullable: string }>(
      `select table_name, is_nullable
         from information_schema.columns
        where table_schema = 'public' and column_name = 'org_id'`,
    );
    // The full list as of 0002. A new table either appears here — a decision that it is
    // tenant-scoped — or the schema has grown a table nobody scoped (Article 15).
    expect(columns.map((column) => column.table_name).sort()).toEqual([
      'contact_point',
      'invitation',
      'organization_setting',
      'password_reset_token',
      'person',
      'session',
      'sign_in_attempt',
      'user_account',
    ]);
    // T-001-06's done-when: exactly one table may have a nullable org_id, because an attempt
    // is recorded before its email resolves to an organisation (`BR-001-10`, `AC-001-02`).
    expect(
      columns
        .filter((column) => column.is_nullable === 'YES')
        .map((column) => column.table_name),
    ).toEqual(['sign_in_attempt']);
  });

  it('stores credentials only as hashes, never as the value itself', async () => {
    const columns = await rows<{ table_name: string; column_name: string }>(
      `select table_name, column_name
         from information_schema.columns
        where table_schema = 'public'
          and table_name in ('user_account','session','invitation','password_reset_token')
          and (column_name like '%hash%' or column_name like '%token%' or column_name like '%password%')`,
    );
    const names = columns.map((column) => column.column_name);
    expect(names).toContain('password_hash');
    expect(names).toContain('token_hash');
    // A bare `password` or `token` column is the mistake this asserts against; the positive
    // assertion above stops an empty result set from satisfying it.
    expect(names.filter((name) => /^(password|token)$/.test(name))).toEqual([]);
  });

  it('makes every session, invitation and reset token unique, so a token cannot resolve twice', async () => {
    const indexes = await rows<{ tablename: string }>(
      `select tablename
         from pg_indexes
        where schemaname = 'public'
          and indexdef ilike '%unique%'
          and indexdef ilike '%(token_hash)%'`,
    );
    expect(indexes.map((index) => index.tablename).sort()).toEqual([
      'invitation',
      'password_reset_token',
      'session',
    ]);
  });

  it('refuses to orphan an account or the person it names (plan.md §2.4)', async () => {
    const constraints = await rows<{
      conname: string;
      confdeltype: string;
      child: string;
      parent: string;
    }>(
      `select c.conname, c.confdeltype, t.relname as child, p.relname as parent
         from pg_constraint c
         join pg_class t on t.oid = c.conrelid
         join pg_class p on p.oid = c.confrelid
        where c.contype = 'f'
          and t.relname in ('user_account','session','invitation','password_reset_token')
        order by c.conname`,
    );
    expect(constraints.map((row) => row.child)).toEqual([
      'invitation',
      'password_reset_token',
      'session',
      'user_account',
    ]);
    // 'r' is RESTRICT: an account may not be deleted while a session still cites it, and a
    // person may not be deleted while an account still names them (`BR-001-11`).
    expect(constraints.filter((row) => row.confdeltype !== 'r')).toEqual([]);
    expect(constraints.find((row) => row.child === 'user_account')?.parent).toBe(
      'person',
    );
  });

  it('offers exactly the three account states, with no deleted value to fall back on', async () => {
    const values = await rows<{ enumlabel: string }>(
      `select e.enumlabel
         from pg_enum e
         join pg_type t on t.oid = e.enumtypid
        where t.typname = 'account_status'
        order by e.enumsortorder`,
    );
    expect(values.map((value) => value.enumlabel)).toEqual([
      'invited',
      'active',
      'deactivated',
    ]);
  });

  it('records the migration as finished, not half-applied', async () => {
    const applied = await rows<{ migration_name: string }>(
      'select migration_name from _prisma_migrations where finished_at is not null and rolled_back_at is null',
    );
    expect(applied.some((row) => row.migration_name.endsWith('_0002_identity'))).toBe(
      true,
    );
  });
});
