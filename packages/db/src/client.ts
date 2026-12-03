import { fileURLToPath } from 'node:url';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { PGlite } from '@electric-sql/pglite';
import pg from 'pg';
import * as schema from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

export const migrationsFolder = fileURLToPath(new URL('../migrations', import.meta.url));

/** Connects to a real PostgreSQL server (development and production). */
export function createDb(databaseUrl: string): { db: Db; close: () => Promise<void> } {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  const db = drizzlePg(pool, { schema }) as unknown as Db;
  return { db, close: () => pool.end() };
}

export async function migrateDb(databaseUrl: string, folder = migrationsFolder): Promise<void> {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  await migratePg(drizzlePg(pool), { migrationsFolder: folder });
  await pool.end();
}

/**
 * An in-memory PostgreSQL (PGlite) with all migrations applied.
 * Used by tests and by "pnpm dev" when no DATABASE_URL is set, so the app
 * runs without installing a database.
 */
export async function createMemoryDb(
  folder = migrationsFolder,
): Promise<{ db: Db; close: () => Promise<void> }> {
  const client = new PGlite();
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder: folder });
  return { db: db as unknown as Db, close: () => client.close() };
}
