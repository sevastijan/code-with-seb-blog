/** Kills the server 100 times while clients retry with the same key. */
import { createTables, freshSchema, openPool } from './lib.mjs';
import { underFire } from './crash.mjs';

const KILLS = Number(process.env.KILLS ?? 100);
const variants = {
  'check first': 'provider_charges',
  'claim first': 'provider_charges',
  'claim with lease': 'provider_charges',
  'claim with lease, key passed on': 'provider_charges',
  'one transaction': 'provider_charges',
  'one transaction, local work': 'payments',
};

/** Runs one variant in its own schema and compares answers with charges. */
async function measure([name, table], index) {
  const schema = freshSchema('crash');
  const db = openPool(schema, 2);
  await createTables(db, schema);
  const { sent, accepted, gaveUp } = await underFire({ kind: 'handler', name, schema, port: 4100 + index, kills: KILLS });
  const { rows: counts } = await db.query(`SELECT order_id, count(*)::int AS n FROM ${table} GROUP BY order_id`);
  await db.end();
  const byOrder = new Map(counts.map((r) => [r.order_id, r.n]));
  const twice = counts.filter((r) => r.n > 1).length;
  const missing = accepted.filter((id) => !byOrder.has(`order-${id}`)).length;
  return [name, sent, twice, gaveUp, missing];
}

// Three at a time, so that the default limit of 100 connections is enough.
const jobs = Object.entries(variants).map((entry, index) => () => measure(entry, index));
const rows = [];
while (jobs.length) rows.push(...(await Promise.all(jobs.splice(0, 3).map((job) => job()))));
console.log(['handler', 'payments', 'charged twice', 'never answered', 'answered 200 without a charge'].join('\t'));
for (const row of rows) console.log(row.join('\t'));
process.exit(0);
