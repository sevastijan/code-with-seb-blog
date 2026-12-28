import { createClient } from 'redis';
import { inTransaction, REDIS, sleep } from './lib.mjs';

const OK = { status: 200 };

/** Prepares what a consumer needs. */
export const openConsumer = async (db, schema) => ({ db, schema, redis: await createClient({ url: REDIS }).connect() });

/** The work of an event: one row in our own database. */
async function apply(db, orderId) {
  await sleep(5);
  await db.query('INSERT INTO payments (order_id) VALUES ($1)', [orderId]);
  await sleep(5);
}

export const consumers = {
  'no check': async ({ db }, id, order) => {
    await apply(db, order);
    return OK;
  },
  'Redis mark before the work': async ({ db, redis, schema }, id, order) => {
    if (await redis.set(`${schema}:${id}`, '1', { NX: true, EX: 600 })) await apply(db, order);
    return OK;
  },
  'Redis mark after the work': async ({ db, redis, schema }, id, order) => {
    if (await redis.exists(`${schema}:${id}`)) return OK;
    await apply(db, order);
    await redis.set(`${schema}:${id}`, '1', { EX: 600 });
    return OK;
  },
  'row in the same transaction': async ({ db }, id, order) => {
    await inTransaction(db, async (tx) => {
      const { rowCount } = await tx.query(`INSERT INTO idempotency_keys (key, request_hash, locked_until) VALUES ($1, '', now()) ON CONFLICT DO NOTHING`, [id]);
      if (rowCount === 1) await apply(tx, order);
    });
    return OK;
  },
};
