/** A slow provider behind one pool of 10 connections. How long does an unrelated query wait? */
import { openPool, percentile, createTables, freshSchema, sleep } from './lib.mjs';
import { handlers } from './handlers.mjs';

const SECONDS = 10;
const PER_SECOND = 20;
const CHARGE_MS = 1000;

console.log(['handler', 'median ms', 'p99 ms', 'reads answered'].join('\t'));
for (const name of ['claim first', 'one transaction']) {
  const schema = freshSchema('pool');
  const db = openPool(schema, 10);
  const provider = openPool(schema, 50);
  await createTables(db, schema);
  const reads = [];
  const work = [];
  for (let tick = 0; tick < SECONDS * PER_SECOND; tick++) {
    work.push(handlers[name]({ db, provider, chargeMs: CHARGE_MS }, `key-${tick}`, `order-${tick}`));
    const start = performance.now();
    work.push(db.query('SELECT 1').then(() => reads.push(performance.now() - start)));
    await sleep(1000 / PER_SECOND);
  }
  await Promise.all(work);
  console.log([name, percentile(reads, 50).toFixed(1), percentile(reads, 99).toFixed(1), reads.length].join('\t'));
  await db.end();
  await provider.end();
}
