/**
 * Runs sagas at the same time on one product. Compares two ways to undo a
 * reservation: put the old number back, or give back what was taken.
 */
import { openPool, sleep } from './lib.mjs';

const START = 1000;
const SAGAS = 200;
const AT_ONCE = 20;
const db = openPool(AT_ONCE);

const undo = {
  'restore the old value': (before) => db.query('UPDATE stock SET quantity = $1', [before]),
  'add the units back': () => db.query('UPDATE stock SET quantity = quantity + 1'),
};

for (const [name, compensate] of Object.entries(undo)) {
  for (let run = 1; run <= 3; run++) {
    await db.query(`DROP TABLE IF EXISTS stock; CREATE TABLE stock (quantity int NOT NULL); INSERT INTO stock VALUES (${START})`);
    let next = 0;
    let sold = 0;
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      while (next < SAGAS) {
        const fails = next++ % 4 === 0;
        const { rows: [{ quantity }] } = await db.query('UPDATE stock SET quantity = quantity - 1 RETURNING quantity');
        await sleep(Math.random() * 20); // payment and shipping
        if (fails) await compensate(quantity + 1);
        else sold++;
      }
    }));
    const { rows: [{ quantity }] } = await db.query('SELECT quantity FROM stock');
    console.log({ undo: name, run, sold, expectedStock: START - sold, actualStock: quantity });
  }
}
await db.end();
