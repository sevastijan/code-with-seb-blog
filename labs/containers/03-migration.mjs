/**
 * Changes a table while two versions of a service use it, and counts what breaks.
 * Needs PostgreSQL: DATABASE_URL=postgres://... node 03-migration.mjs
 */
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

const connectionString = process.env.DATABASE_URL;
const schema = `deploy_${Date.now().toString(36)}`;
const options = `-c search_path=${schema}`;
const pool = new pg.Pool({ connectionString, options, max: 60 });
const admin = new pg.Pool({ connectionString, options, max: 4 });

/** Creates one table with 10,000 customers. */
async function createTable(name) {
  await admin.query(`CREATE TABLE ${name} (id int PRIMARY KEY, name text NOT NULL)`);
  await admin.query(`INSERT INTO ${name} SELECT i, 'Customer ' || i FROM generate_series(1, 10000) i`);
}

/** Runs one query 100 times a second until stopped, and returns the counts. */
function traffic(sql) {
  let active = true;
  const running = (async () => {
    const results = [];
    while (active) {
      const started = performance.now();
      const id = 1 + Math.floor(Math.random() * 10000);
      results.push(pool.query(sql, [id]).then(
        () => ({ ms: performance.now() - started }),
        (error) => ({ ms: performance.now() - started, code: error.code }),
      ));
      await sleep(10);
    }
    return Promise.all(results);
  })();
  return async () => {
    active = false;
    const results = await running;
    const failed = results.filter((result) => result.code);
    return {
      queries: results.length,
      failed: failed.length,
      code: failed[0]?.code ?? '',
      'slowest ms': Math.round(Math.max(...results.map((result) => result.ms))),
      'over 500 ms': results.filter((result) => result.ms > 500).length,
    };
  };
}

/** Keeps a transaction with one read open, like a report or a forgotten session. */
async function longRead(table, ms) {
  const client = await admin.connect();
  await client.query('BEGIN');
  await client.query(`SELECT count(*) FROM ${table}`);
  await sleep(ms);
  await client.query('COMMIT');
  client.release();
}

/** Repeats a schema change that gives up quickly when it cannot get its lock. */
async function withLockTimeout(sql) {
  const client = await admin.connect();
  try {
    await client.query("SET lock_timeout = '200ms'");
    for (let attempt = 1; ; attempt++) {
      try {
        await client.query(sql);
        return attempt;
      } catch (error) {
        if (error.code !== '55P03') throw error;
        await sleep(500);
      }
    }
  } finally {
    await client.query('RESET lock_timeout');
    client.release();
  }
}

await admin.query(`CREATE SCHEMA ${schema}`);
const rows = [];

// 1. The new version needs a new column name, the old version still reads the old one.
await createTable('renamed');
let stop = traffic('SELECT id, name FROM renamed WHERE id = $1');
await sleep(1000);
await admin.query('ALTER TABLE renamed RENAME COLUMN name TO full_name');
await sleep(3000);
rows.push({ change: 'rename, old version runs 3 more seconds', ...(await stop()) });

// 2. The same goal, but the old column stays until the old version is gone.
await createTable('expanded');
stop = traffic('SELECT id, name FROM expanded WHERE id = $1');
await sleep(1000);
await admin.query('ALTER TABLE expanded ADD COLUMN full_name text');
await sleep(3000);
rows.push({ change: 'add a column, keep the old one', ...(await stop()) });

// 3. A harmless change waits behind a long read, and every new query waits behind the change.
await createTable('queued');
stop = traffic('SELECT id, name FROM queued WHERE id = $1');
await sleep(1000);
let report = longRead('queued', 3000);
await sleep(200);
await admin.query('ALTER TABLE queued ADD COLUMN full_name text');
await report;
await sleep(500);
rows.push({ change: 'add a column behind a 3 s read', ...(await stop()) });

// 4. The same change with a short lock timeout and a retry.
await createTable('retried');
stop = traffic('SELECT id, name FROM retried WHERE id = $1');
await sleep(1000);
report = longRead('retried', 3000);
await sleep(200);
const attempts = await withLockTimeout('ALTER TABLE retried ADD COLUMN full_name text');
await report;
await sleep(500);
rows.push({ change: `the same, lock_timeout 200 ms, ${attempts} attempts`, ...(await stop()) });

console.table(rows);
await pool.end();
await admin.end();
