import { testDatabaseUrl } from './database.js';

/**
 * Fails the run before a single test executes when the disposable database is missing or
 * the URL names another one. This is the only check that cannot be skipped by forgetting
 * to import a helper, because Vitest runs it for the whole project.
 */
export default function setup(): void {
  testDatabaseUrl();
}
