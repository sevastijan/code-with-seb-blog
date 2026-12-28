/** Sends every payment three times and counts how often the provider charged. */
import { openPool, percentile, createTables, freshSchema, sleep } from './lib.mjs';
import { handlers } from './handlers.mjs';

const PAYMENTS = 500;
const AT_ONCE = 5;
const GAPS = [0, 5, 100];

console.log(['handler', 'gap between copies', 'charged twice or more', 'charges', 'answers 200', 'answers 409', 'median ms'].join('\t'));
for (const name of ['no key', 'check first', 'one transaction', 'claim first']) {
  for (const gap of GAPS) {
    const schema = freshSchema('dup');
    const db = openPool(schema, 20);
    const provider = openPool(schema, 20);
    await createTables(db, schema);
    const statuses = {};
    const times = [];
    const queue = Array.from({ length: PAYMENTS }, (_, i) => i);
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
        await Promise.all([0, 1, 2].map(async (copy) => {
          await sleep(copy * gap);
          const start = performance.now();
          const { status } = await handlers[name]({ db, provider }, `key-${i}`, `order-${i}`);
          times.push(performance.now() - start);
          statuses[status] = (statuses[status] ?? 0) + 1;
        }));
      }
    }));
    const { rows: [r] } = await db.query('SELECT count(*) FILTER (WHERE n > 1)::int AS twice, sum(n)::int AS charges FROM (SELECT count(*) AS n FROM provider_charges GROUP BY order_id) t');
    console.log([name, `${gap} ms`, r.twice, r.charges, statuses[200] ?? 0, statuses[409] ?? 0, percentile(times, 50).toFixed(0)].join('\t'));
    await db.end();
    await provider.end();
  }
}
