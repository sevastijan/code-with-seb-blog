/**
 * Pushes events through an outbox while an unrelated transaction stays open,
 * and measures how much work one empty-queue poll takes.
 */
import { openPool, percentile } from './lib.mjs';

const EVENTS = 200000;
const CHUNK = 1000;
const POLL = 'SELECT id FROM outbox WHERE published_at IS NULL ORDER BY id LIMIT 100 FOR UPDATE SKIP LOCKED';

const pool = openPool(4);

/** Time and pages for one poll. The median of 21 runs. */
async function measurePoll() {
  const times = [];
  let pages = 0;
  for (let i = 0; i < 21; i++) {
    const { rows } = await pool.query(`EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON) ${POLL}`);
    const [plan] = rows[0]['QUERY PLAN'];
    times.push(plan['Execution Time']);
    pages = plan.Plan['Shared Hit Blocks'] + plan.Plan['Shared Read Blocks'];
  }
  return { pollMs: percentile(times, 50), pages };
}

const finish = {
  'mark as published': `UPDATE outbox SET published_at = now() WHERE published_at IS NULL`,
  'delete after publishing': `DELETE FROM outbox`,
};

for (const [mode, sql] of Object.entries(finish)) {
  for (const longTransaction of [false, true]) {
    await pool.query(`DROP TABLE IF EXISTS outbox;
      CREATE TABLE outbox (id bigserial PRIMARY KEY, payload text NOT NULL, published_at timestamptz);
      CREATE INDEX outbox_pending ON outbox (id) WHERE published_at IS NULL;`);
    const report = await pool.connect();
    if (longTransaction) {
      await report.query('BEGIN ISOLATION LEVEL REPEATABLE READ');
      await report.query('SELECT count(*) FROM outbox');
    }
    const before = await measurePoll();
    for (let done = 0; done < EVENTS; done += CHUNK) {
      await pool.query(`INSERT INTO outbox (payload) SELECT repeat('x', 300) FROM generate_series(1, ${CHUNK})`);
      await pool.query(sql);
    }
    await pool.query('VACUUM ANALYZE outbox');
    const after = await measurePoll();
    const { rows: [size] } = await pool.query(
      `SELECT pg_size_pretty(pg_table_size('outbox')) AS table, pg_size_pretty(pg_relation_size('outbox_pending')) AS "pendingIndex"`);
    if (longTransaction) await report.query('COMMIT');
    report.release();
    await pool.query('VACUUM ANALYZE outbox');
    const released = await measurePoll();
    console.log({ mode, longTransaction, before, after, ...size, afterItEndsAndVacuum: released });
  }
}
await pool.end();
