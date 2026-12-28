/**
 * 1,000 subscriptions change status five times. Events arrive late, out of order
 * and sometimes twice. Counts how many end with an old status.
 */
import { freshSchema, inTransaction, openPool, sleep } from './lib.mjs';

const SUBSCRIPTIONS = 1000;
const CHANGES = 5;
const schema = freshSchema('orders');
const db = openPool(schema, 20);
await db.query(`CREATE SCHEMA ${schema}`);
const random = (ms) => Math.random() * ms;

/** The provider: the truth, reachable through an API with 5 to 40 ms of delay. */
const truth = new Map();
async function fetchCurrent(id) {
  await sleep(2 + random(15));
  const { version } = truth.get(id);
  await sleep(3 + random(20));
  return version;
}

const save = (client, id, version) => client.query('UPDATE subscriptions SET version = $2 WHERE id = $1', [id, version]);

const strategies = {
  'save what the event says': (event) => save(db, event.id, event.version),
  'newer created wins': (event) => db.query('UPDATE subscriptions SET version = $2, created = $3 WHERE id = $1 AND created <= $3', [event.id, event.version, event.created]),
  'fetch the current state': async (event) => save(db, event.id, await fetchCurrent(event.id)),
  'fetch while holding a row lock': (event) => inTransaction(db, async (tx) => {
    await tx.query('SELECT 1 FROM subscriptions WHERE id = $1 FOR UPDATE', [event.id]);
    await save(tx, event.id, await fetchCurrent(event.id));
  }),
  'version from the provider': (event) => db.query('UPDATE subscriptions SET version = $2 WHERE id = $1 AND version < $2', [event.id, event.version]),
};

/** Delivers after a short delay. One in ten first attempts fails and comes back later. */
async function deliver(event, handle) {
  await sleep(random(30));
  if (Math.random() < 0.1) await sleep(100 + random(400));
  await handle(event);
  if (Math.random() < 0.05) await handle(event);
}

console.log(['strategy', 'subscriptions with an old status'].join('\t'));
for (const [name, handle] of Object.entries(strategies)) {
  await db.query(`CREATE TABLE IF NOT EXISTS subscriptions (id int PRIMARY KEY, version int NOT NULL DEFAULT 0, created bigint NOT NULL DEFAULT 0);
    INSERT INTO subscriptions (id) SELECT generate_series(1, ${SUBSCRIPTIONS})
    ON CONFLICT (id) DO UPDATE SET version = 0, created = 0`);
  const ids = Array.from({ length: SUBSCRIPTIONS }, (_, i) => i + 1);
  await Promise.all(Array.from({ length: 50 }, async () => {
    for (let id = ids.pop(); id; id = ids.pop()) {
      const deliveries = [];
      for (let version = 1; version <= CHANGES; version++) {
        truth.set(id, { version });
        deliveries.push(deliver({ id, version, created: Math.floor(Date.now() / 1000) }, handle));
        await sleep(random(20));
      }
      await Promise.all(deliveries);
    }
  }));
  const { rows: [r] } = await db.query('SELECT count(*)::int AS stale FROM subscriptions WHERE version < $1', [CHANGES]);
  console.log([name, r.stale].join('\t'));
}
await db.end();
