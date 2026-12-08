// Prisma 7 configuration (prisma.config.ts is the v7 replacement for the `url` that used
// to live in schema.prisma). ESM only, because every package here is ESM.
import { defineConfig, env } from 'prisma/config';

// Prisma 7 does not read `.env` itself, and docs/conventions.md refuses `dotenv` — so the
// file is loaded by Node, exactly as the test harness does it. Node does not overwrite a
// variable that is already set, so a CI job that exports the URL wins over the file.
try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch {
  // No file: the variables come from the environment, and a missing one fails below.
}

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  datasource: {
    // Migrations run as the owner role; the application never sees this URL (ADR-003).
    // `env()` throws a named error when the variable is absent, which is the behaviour
    // wanted here: a migrate that quietly fell back to some default would be a schema
    // change against a database nobody chose.
    url: env('MIGRATE_DATABASE_URL'),
  },
});
