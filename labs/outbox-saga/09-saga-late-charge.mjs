/**
 * The orchestrator gives up on a slow payment call and compensates, while the
 * charge is still on its way. Counts cancelled orders that end up charged.
 */
import { randomUUID } from 'node:crypto';
import { openPool, sleep } from './lib.mjs';

const ORDERS = 1000;
const LOOPS = 20;
const TIMEOUT_MS = 50;
const db = openPool(20);

/** Refund by looking for a charge. When there is none, there is nothing to do. */
const naive = {
  charge: (order) => db.query(`INSERT INTO payments (order_id, status) VALUES ($1, 'charged') ON CONFLICT DO NOTHING`, [order]),
  cancel: (order) => db.query(`UPDATE payments SET status = 'refunded' WHERE order_id = $1`, [order]),
};

/** Cancelling always leaves a row, so a charge that comes later finds it. */
const tombstone = {
  charge: naive.charge,
  cancel: (order) => db.query(
    `INSERT INTO payments (order_id, status) VALUES ($1, 'cancelled')
     ON CONFLICT (order_id) DO UPDATE SET status = 'refunded' WHERE payments.status = 'charged'`, [order]),
};

for (const [name, payments] of Object.entries({ 'refund only what exists': naive, 'cancel leaves a record': tombstone })) {
  await db.query(`DROP TABLE IF EXISTS payments; CREATE TABLE payments (order_id uuid PRIMARY KEY, status text NOT NULL)`);
  const cancelled = [];
  const inFlight = [];
  const placeOrder = async () => {
    const order = randomUUID();
    // The request waits somewhere on the network for 0 to 60 ms before it reaches the service.
    const call = sleep(Math.random() * 60).then(() => payments.charge(order));
    inFlight.push(call);
    const result = await Promise.race([call.then(() => 'ok'), sleep(TIMEOUT_MS).then(() => 'timeout')]);
    if (result === 'timeout') {
      cancelled.push(order);
      await payments.cancel(order);
    }
  };
  await Promise.all(Array.from({ length: LOOPS }, async () => { for (let i = 0; i < ORDERS / LOOPS; i++) await placeOrder(); }));
  await Promise.all(inFlight);
  const { rows: [{ count }] } = await db.query(
    `SELECT count(*)::int FROM payments WHERE status = 'charged' AND order_id = ANY($1)`, [cancelled]);
  console.log({ payments: name, orders: ORDERS, timedOutAndCancelled: cancelled.length, cancelledButCharged: count });
}
await db.end();
