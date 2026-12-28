/** Checks the version transforms, then measures what a long chain of them costs. */
import assert from 'node:assert/strict';
import { fromClient, toClient } from './versions.mjs';

const latest = { id: 'ord_1', status: 'refunded', total: { amount: 4999, currency: 'EUR' } };
assert.deepEqual(toClient('2026-01-01', latest), { id: 'ord_1', status: 'paid', total: 4999 });
assert.deepEqual(toClient('2026-03-01', latest), { id: 'ord_1', status: 'paid', total: { amount: 4999, currency: 'EUR' } });
assert.deepEqual(toClient('2026-09-01', latest), latest);
assert.deepEqual(fromClient('2026-01-01', { total: 100 }), { total: { amount: 100, currency: 'EUR' } });
console.log('transforms: ok');

const list = Array.from({ length: 100 }, (_, i) => ({
  id: `ord_${i}`, number: i, status: 'paid', total: { amount: 4999, currency: 'EUR' },
  createdAt: '2026-12-28T10:00:00Z', note: 'Leave at the door', customer: { name: 'Ada', email: 'ada@example.com' },
}));
/** Each step renames a field, which copies the object, as a typical transform does. */
const chain = (length) => Array.from({ length }, (_, i) => (order) => {
  const { [i % 2 ? 'remark' : 'note']: value, ...rest } = order;
  return { ...rest, [i % 2 ? 'note' : 'remark']: value };
});

for (const steps of [0, 1, 10, 50, 100]) {
  const transforms = chain(steps);
  const times = [];
  for (let run = 0; run < 1200; run++) {
    const started = performance.now();
    JSON.stringify(list.map((order) => transforms.reduce((body, step) => step(body), order)));
    if (run >= 200) times.push(performance.now() - started);
  }
  times.sort((a, b) => a - b);
  console.log({ versionsBehind: steps, orders: list.length, medianMs: times[500].toFixed(3), p99Ms: times[990].toFixed(3) });
}
