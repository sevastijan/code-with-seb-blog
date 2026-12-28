import pg from 'pg';

const BASE = process.env.LAB_DB ?? 'postgresql://postgres@127.0.0.1:5544/postgres';
export const REDIS = process.env.LAB_REDIS ?? 'redis://127.0.0.1:6399';

/** Opens a pool. Every variant works in its own schema, so variants can run side by side. */
export const openPool = (schema = 'public', max = 10) =>
  new pg.Pool({ connectionString: BASE, max, application_name: 'lab', options: `-c search_path=${schema}` });

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Runs the callback in one transaction and always gives the connection back. */
export async function inTransaction(pool, callback) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

let opened = 0;

/** A schema name that no earlier run has used, so nothing has to be removed. */
export const freshSchema = (prefix) => `${prefix}_${Date.now().toString(36)}_${opened++}`;

/** Creates a schema with the key table and the tables of a pretend payment provider. */
export async function createTables(pool, schema) {
  await pool.query(`
    CREATE SCHEMA ${schema};
    SET search_path = ${schema};
    CREATE TABLE idempotency_keys (
      key text PRIMARY KEY,
      request_hash text NOT NULL,
      response jsonb,
      locked_until timestamptz NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE TABLE payments (id bigint GENERATED ALWAYS AS IDENTITY, order_id text NOT NULL);
    CREATE TABLE provider_charges (id bigint GENERATED ALWAYS AS IDENTITY, order_id text NOT NULL, provider_key text UNIQUE);`);
}

/** Nearest-rank percentile. */
export const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
};
