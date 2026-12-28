/** Calling an async function starts it. */
import { setTimeout as sleep } from 'node:timers/promises';

const t0 = performance.now();

/** Pretend to wait for the network. */
const fetchIt = async (name) => {
  console.log(`  start ${name} at ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  await sleep(500);
  return name;
};
const a = fetchIt('a');
const b = fetchIt('b');
await a; await b;
console.log(`promises: ${((performance.now() - t0) / 1000).toFixed(1)}s`);
