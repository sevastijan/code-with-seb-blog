/**
 * Kills an order service with SIGKILL at random moments and compares the
 * orders in Postgres with the events in the broker.
 */
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { inTransaction, openBroker, openPool, sleep } from './lib.mjs';

const KILLS = Number(process.env.KILLS ?? 100);
const LOOPS = 10;
const STREAM = 'lab:orders';

const insertOrder = (db, id) => db.query('INSERT INTO orders (id) VALUES ($1)', [id]);
const publish = (broker, id) => broker.xAdd(STREAM, '*', { id });

/** Each strategy saves one order and announces it. */
const strategies = {
  'commit, then publish': async (pool, broker, id) => {
    await inTransaction(pool, (tx) => insertOrder(tx, id));
    await publish(broker, id);
  },
  'publish, then commit': async (pool, broker, id) => {
    await inTransaction(pool, async (tx) => {
      await insertOrder(tx, id);
      await publish(broker, id);
    });
  },
  outbox: async (pool, broker, id) => {
    await inTransaction(pool, async (tx) => {
      await insertOrder(tx, id);
      await tx.query('INSERT INTO outbox (order_id) VALUES ($1)', [id]);
    });
  },
};

/** Publishes one batch and marks it. Returns the number of rows. */
const relayBatch = (pool, broker) =>
  inTransaction(pool, async (tx) => {
    const { rows } = await tx.query(
      `SELECT id, order_id FROM outbox WHERE published_at IS NULL
       ORDER BY id LIMIT 20 FOR UPDATE SKIP LOCKED`,
    );
    for (const row of rows) await publish(broker, row.order_id);
    await tx.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1)', [rows.map((r) => r.id)]);
    return rows.length;
  });

async function child(name) {
  const pool = openPool(LOOPS + 1);
  const broker = await openBroker();
  await pool.query('SELECT 1');
  process.send('ready');
  const loops = Array.from({ length: LOOPS }, async () => {
    for (;;) await strategies[name](pool, broker, randomUUID());
  });
  if (name === 'outbox') loops.push((async () => { for (;;) if (!(await relayBatch(pool, broker))) await sleep(5); })());
  await Promise.all(loops);
}

/** Starts a child, lets it work for a random time and kills it. */
const runAndKill = (name) =>
  new Promise((resolve) => {
    const worker = fork(fileURLToPath(import.meta.url), [name]);
    worker.on('message', () => setTimeout(() => worker.kill('SIGKILL'), 50 + Math.random() * 100));
    worker.on('exit', resolve);
  });

if (process.argv[2]) {
  await child(process.argv[2]);
} else {
  const pool = openPool();
  const broker = await openBroker();
  for (const name of Object.keys(strategies)) {
    await pool.query(`DROP TABLE IF EXISTS orders, outbox;
      CREATE TABLE orders (id uuid PRIMARY KEY);
      CREATE TABLE outbox (id bigserial PRIMARY KEY, order_id uuid NOT NULL, published_at timestamptz);`);
    await broker.del(STREAM);
    for (let i = 0; i < KILLS; i++) await runAndKill(name);
    if (name === 'outbox') while (await relayBatch(pool, broker));

    const orders = new Set((await pool.query('SELECT id FROM orders')).rows.map((r) => r.id));
    const events = (await broker.xRange(STREAM, '-', '+')).map((entry) => entry.message.id);
    const unique = new Set(events);
    console.log({
      strategy: name,
      kills: KILLS,
      orders: orders.size,
      ordersWithoutEvent: [...orders].filter((id) => !unique.has(id)).length,
      eventsWithoutOrder: [...unique].filter((id) => !orders.has(id)).length,
      duplicateEvents: events.length - unique.size,
    });
  }
  await pool.end();
  await broker.close();
}
