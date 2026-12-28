import { inTransaction, sleep } from './lib.mjs';

const IN_PROGRESS = { status: 409, body: { error: 'request_in_progress' } };
const done = (body) => ({ status: 200, body });

/**
 * The payment provider. It commits on its own, like any service behind HTTP.
 * With a provider key it returns the first charge instead of making another one.
 */
export async function charge(provider, orderId, providerKey = null, ms = 20) {
  await sleep(ms / 2);
  await provider.query('INSERT INTO provider_charges (order_id, provider_key) VALUES ($1, $2) ON CONFLICT (provider_key) DO NOTHING', [orderId, providerKey]);
  await sleep(ms / 2);
  return { orderId, status: 'paid' };
}

const find = (db, key) => db.query('SELECT response FROM idempotency_keys WHERE key = $1', [key]).then((r) => r.rows[0]);

/** Reads the key first and writes it at the end. */
async function checkFirst({ db, provider }, key, orderId) {
  const known = await find(db, key);
  if (known) return done(known.response);
  const response = await charge(provider, orderId);
  await db.query(`INSERT INTO idempotency_keys (key, request_hash, response, locked_until) VALUES ($1, '', $2, now()) ON CONFLICT DO NOTHING`, [key, response]);
  return done(response);
}

/** Key, charge and response in one transaction. A duplicate waits on the primary key. */
const oneTransaction = ({ db, provider, chargeMs }, key, orderId) =>
  inTransaction(db, async (tx) => {
    const { rowCount } = await tx.query(`INSERT INTO idempotency_keys (key, request_hash, locked_until) VALUES ($1, '', now()) ON CONFLICT DO NOTHING`, [key]);
    if (rowCount === 0) return done((await find(tx, key)).response);
    const response = await charge(provider, orderId, null, chargeMs);
    await tx.query('UPDATE idempotency_keys SET response = $2 WHERE key = $1', [key, response]);
    return done(response);
  });

/** One transaction again, but the work is a row in the same database. */
const localWork = ({ db }, key, orderId) =>
  inTransaction(db, async (tx) => {
    const { rowCount } = await tx.query(`INSERT INTO idempotency_keys (key, request_hash, locked_until) VALUES ($1, '', now()) ON CONFLICT DO NOTHING`, [key]);
    if (rowCount === 0) return done((await find(tx, key)).response);
    await sleep(10);
    await tx.query('INSERT INTO payments (order_id) VALUES ($1)', [orderId]);
    await sleep(10);
    const response = { orderId, status: 'paid' };
    await tx.query('UPDATE idempotency_keys SET response = $2 WHERE key = $1', [key, response]);
    return done(response);
  });

/**
 * Claims the key in its own short transaction, then works, then saves the response.
 * With a lease, a later request may take over a key that its first owner never finished.
 */
const claimFirst = ({ lease, providerKey }) => async ({ db, provider, chargeMs }, key, orderId) => {
  const { rowCount } = await db.query(
    `INSERT INTO idempotency_keys (key, request_hash, locked_until)
     VALUES ($1, '', now() + interval '500 milliseconds')
     ON CONFLICT (key) DO UPDATE SET locked_until = excluded.locked_until
       WHERE $2 AND idempotency_keys.response IS NULL AND idempotency_keys.locked_until < now()`,
    [key, lease]);
  if (rowCount === 0) {
    const known = await find(db, key);
    return known.response ? done(known.response) : IN_PROGRESS;
  }
  const response = await charge(provider, orderId, providerKey ? key : null, chargeMs);
  await db.query('UPDATE idempotency_keys SET response = $2 WHERE key = $1', [key, response]);
  return done(response);
};

export const handlers = {
  'no key': async ({ provider }, key, orderId) => done(await charge(provider, orderId)),
  'check first': checkFirst,
  'one transaction': oneTransaction,
  'one transaction, local work': localWork,
  'claim first': claimFirst({ lease: false }),
  'claim with lease': claimFirst({ lease: true }),
  'claim with lease, key passed on': claimFirst({ lease: true, providerKey: true }),
};
