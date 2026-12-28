/**
 * Runs 1 to 8 relays over the same backlog with four ways to claim rows.
 * Reports speed, duplicates and events that arrive out of order for one order.
 */
import { inTransaction, openBroker, openPool, sleep } from './lib.mjs';

const EVENTS = 10000;
const ORDERS = 200;
const BATCH = 50;
const PARTITIONS = 16;
const STREAM = 'lab:relays';

const pending = (extra = '') => `SELECT id, order_id, seq FROM outbox WHERE published_at IS NULL ${extra} ORDER BY id LIMIT ${BATCH}`;

const claims = {
  'plain SELECT': (tx) => tx.query(pending()),
  'FOR UPDATE': (tx) => tx.query(`${pending()} FOR UPDATE`),
  'FOR UPDATE SKIP LOCKED': (tx) => tx.query(`${pending()} FOR UPDATE SKIP LOCKED`),
  'one relay per partition': async (tx) => {
    // Start at a random partition so that relays do not all try the same one first.
    const start = Math.floor(Math.random() * PARTITIONS);
    for (let i = 0; i < PARTITIONS; i++) {
      const partition = (start + i) % PARTITIONS;
      // The EXISTS keeps a relay from holding locks on empty partitions until its commit.
      const lock = await tx.query(
        `SELECT pg_try_advisory_xact_lock(42, $1::int) AS locked WHERE EXISTS (
           SELECT 1 FROM outbox WHERE published_at IS NULL AND order_id % ${PARTITIONS} = $1::int)`, [partition]);
      if (!lock.rows[0]?.locked) continue;
      const result = await tx.query(pending(`AND order_id % ${PARTITIONS} = ${partition}`));
      if (result.rows.length) return result;
    }
    return { rows: [] };
  },
};

async function relay(pool, broker, claim) {
  for (let empty = 0; empty < 5; ) {
    const count = await inTransaction(pool, async (tx) => {
      const { rows } = await claim(tx);
      if (!rows.length) return 0;
      await sleep(2 + Math.random() * 8); // A broker is never local, and never equally fast.
      await Promise.all(rows.map((r) => broker.xAdd(STREAM, '*', { id: r.id, order: String(r.order_id), seq: String(r.seq) })));
      await tx.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1)', [rows.map((r) => r.id)]);
      return rows.length;
    });
    empty = count ? 0 : empty + 1;
    if (!count) await sleep(5);
  }
}

const pool = openPool(12);
const broker = await openBroker();
for (const [name, claim] of Object.entries(claims)) {
  for (const relays of [1, 4, 8]) {
    await pool.query(`DROP TABLE IF EXISTS outbox;
      CREATE TABLE outbox (id bigserial PRIMARY KEY, order_id int NOT NULL, seq int NOT NULL, published_at timestamptz);
      SELECT setseed(0.42);
      INSERT INTO outbox (order_id, seq)
        SELECT order_id, row_number() OVER (PARTITION BY order_id ORDER BY i)
        FROM (SELECT i, floor(random() * ${ORDERS})::int AS order_id FROM generate_series(1, ${EVENTS}) i) e ORDER BY i;
      CREATE INDEX ON outbox (id) WHERE published_at IS NULL;`);
    await pool.query('ANALYZE outbox');
    await broker.del(STREAM);
    const started = performance.now();
    await Promise.all(Array.from({ length: relays }, () => relay(pool, broker, claim)));
    const seconds = (performance.now() - started) / 1000;

    const entries = (await broker.xRange(STREAM, '-', '+')).map((e) => e.message);
    const seen = new Set();
    const lastSeq = new Map();
    let outOfOrder = 0;
    for (const { id, order, seq } of entries) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (Number(seq) < (lastSeq.get(order) ?? -1)) outOfOrder++;
      else lastSeq.set(order, Number(seq));
    }
    console.log({ claim: name, relays, eventsPerSecond: Math.round(seen.size / seconds), delivered: seen.size, duplicates: entries.length - seen.size, outOfOrder });
  }
}
await pool.end();
await broker.close();
