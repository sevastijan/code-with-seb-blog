/** Delivers events until they are accepted, repeats 10% of them, and kills the consumer 100 times. */
import { createTables, freshSchema, openPool } from './lib.mjs';
import { underFire } from './crash.mjs';
import { consumers } from './consumers.mjs';

const KILLS = Number(process.env.KILLS ?? 100);
const rows = await Promise.all(Object.keys(consumers).map(async (name, index) => {
  const schema = freshSchema('hook');
  const db = openPool(schema, 2);
  await createTables(db, schema);
  const { accepted } = await underFire({ kind: 'consumer', name, schema, port: 4200 + index, kills: KILLS, extraCopies: 0.1 });
  const { rows: counts } = await db.query('SELECT order_id, count(*)::int AS n FROM payments GROUP BY order_id');
  await db.end();
  const byOrder = new Map(counts.map((r) => [r.order_id, r.n]));
  return [name, accepted.length, accepted.filter((id) => !byOrder.has(`order-${id}`)).length, counts.filter((r) => r.n > 1).length];
}));
console.log(['consumer', 'accepted events', 'accepted but never applied', 'applied twice'].join('\t'));
for (const row of rows) console.log(row.join('\t'));
process.exit(0);
