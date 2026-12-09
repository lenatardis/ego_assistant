/**
 * The database as the assistant uses it: queries inside one transaction.
 * Production: Neon over WebSockets (Pool), connected and closed within the
 * request, as Neon's driver requires in serverless functions. Tests: PGlite.
 */
import { Pool } from '@neondatabase/serverless';

export type Query = <T = Record<string, unknown>>(text: string, params?: unknown[]) => Promise<T[]>;

export type Db = {
  /** Run `fn` in one transaction; rolled back if it throws. */
  transaction<T>(fn: (query: Query) => Promise<T>): Promise<T>;
  close(): Promise<void>;
};

export function neonDb(connectionString: string): Db {
  const pool = new Pool({ connectionString, max: 1 });
  pool.on('error', (e: unknown) => console.error('db pool error', e));
  return {
    async transaction(fn) {
      const client = await pool.connect();
      const query: Query = async (text, params) =>
        (await client.query(text, params as unknown[])).rows as never;
      try {
        await client.query('BEGIN');
        const result = await fn(query);
        await client.query('COMMIT');
        return result;
      } catch (e) {
        await client.query('ROLLBACK').catch(() => {});
        throw e;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** Both tables, created on first use (no migration step to run by hand). */
const SCHEMA = `
CREATE TABLE IF NOT EXISTS assistant_requests (
  key text NOT NULL,
  app text NOT NULL,
  created_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS assistant_requests_key_time ON assistant_requests (key, created_at);
CREATE INDEX IF NOT EXISTS assistant_requests_app_time ON assistant_requests (app, created_at);
CREATE TABLE IF NOT EXISTS help_chunks (
  id text PRIMARY KEY,
  app text NOT NULL,
  lang text NOT NULL,
  roles text[] NOT NULL,
  title text NOT NULL,
  text text NOT NULL,
  page text,
  hash text NOT NULL,
  embedding double precision[] NOT NULL
);
`;

let schemaReady: Promise<void> | null = null;

export function ensureSchema(db: Db): Promise<void> {
  schemaReady ??= db
    .transaction(async (query) => {
      await query(`SELECT pg_advisory_xact_lock(hashtext('ego-assistant-schema'))`);
      for (const statement of SCHEMA.split(';').map((s) => s.trim()).filter(Boolean)) {
        await query(statement);
      }
    })
    .catch((e) => {
      schemaReady = null;
      throw e;
    });
  return schemaReady;
}

/** Forget that the schema was made (tests with a fresh database). */
export const resetSchemaCache = () => {
  schemaReady = null;
};
