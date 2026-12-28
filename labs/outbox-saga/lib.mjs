import pg from 'pg';
import { createClient } from 'redis';

export const DB = process.env.LAB_DB ?? 'postgresql://postgres@127.0.0.1:5544/postgres';
export const REDIS = process.env.LAB_REDIS ?? 'redis://127.0.0.1:6399';

/** Opens a pool of database connections. */
export const openPool = (max = 10) => new pg.Pool({ connectionString: DB, max });

/** Opens the broker. A Redis stream stands in for any message broker. */
export const openBroker = async () => createClient({ url: REDIS }).connect();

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
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/** Nearest-rank percentile. */
export const percentile = (values, p) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
};
