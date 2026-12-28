/**
 * Kills a saga orchestrator at random moments, restarts it, and counts orders
 * that were left half done or charged twice.
 */
import { fork } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { openPool, sleep } from './lib.mjs';

const KILLS = Number(process.env.KILLS ?? 100);
const LOOPS = 10;

/** The three services. Every call commits on its own, as a remote call would. */
const services = (db, keyed) => {
  const act = async (order, kind) => {
    await sleep(1);
    await db.query(
      `INSERT INTO effects (order_id, kind, key) VALUES ($1, $2, $3) ON CONFLICT (key) DO NOTHING`,
      [order, kind, keyed ? `${order}:${kind}` : randomUUID()]);
  };
  return {
    reserve: (order) => act(order, 'reserve'),
    release: (order) => act(order, 'release'),
    charge: (order) => act(order, 'charge'),
    refund: (order) => act(order, 'refund'),
    /** The carrier refuses every fourth order. */
    ship: async (order) => {
      if (parseInt(order.slice(0, 2), 16) % 4 === 0) throw new Error('refused');
      await act(order, 'ship');
    },
  };
};

const STEPS = [
  { run: 'reserve', undo: 'release' },
  { run: 'charge', undo: 'refund' },
  { run: 'ship' },
];

/** The version most examples show: the progress lives in local variables. */
async function sagaInMemory(db, service, order) {
  const done = [];
  try {
    for (const step of STEPS) {
      await service[step.run](order);
      done.push(step);
    }
  } catch {
    for (const step of done.reverse()) if (step.undo) await service[step.undo](order);
  }
}

/** Continues a saga from its saved row until it is completed or compensated. */
async function sagaPersisted(db, service, saga) {
  const save = (status, step) => {
    Object.assign(saga, { status, step });
    return db.query('UPDATE sagas SET status = $2, step = $3 WHERE order_id = $1', [saga.order_id, status, step]);
  };
  while (saga.status === 'running') {
    if (saga.step === STEPS.length) return save('completed', saga.step);
    try {
      await service[STEPS[saga.step].run](saga.order_id);
    } catch {
      await save('compensating', saga.step - 1);
      break;
    }
    await save('running', saga.step + 1);
  }
  while (saga.status === 'compensating') {
    if (saga.step < 0) return save('compensated', -1);
    const { undo } = STEPS[saga.step];
    if (undo) await service[undo](saga.order_id);
    await save('compensating', saga.step - 1);
  }
}

const variants = {
  'try/catch in memory': { keyed: false },
  'saved progress': { persisted: true, keyed: false },
  'saved progress, idempotent steps': { persisted: true, keyed: true },
};

/** Creates and finishes one order. */
async function placeOrder(db, service, persisted) {
  const order = randomUUID();
  await db.query('INSERT INTO sagas (order_id) VALUES ($1)', [order]);
  if (persisted) await sagaPersisted(db, service, { order_id: order, status: 'running', step: 0 });
  else await sagaInMemory(db, service, order);
}

/** Finishes every saga that a dead process left behind. */
async function recover(db, service) {
  const { rows } = await db.query(`SELECT * FROM sagas WHERE status IN ('running', 'compensating')`);
  await Promise.all(rows.map((saga) => sagaPersisted(db, service, saga)));
}

if (process.argv[2]) {
  const { persisted, keyed } = variants[process.argv[2]];
  const db = openPool(LOOPS);
  const service = services(db, keyed);
  await db.query('SELECT 1');
  process.send('ready');
  if (persisted) await recover(db, service);
  await Promise.all(Array.from({ length: LOOPS }, async () => { for (;;) await placeOrder(db, service, persisted); }));
} else {
  const db = openPool();
  for (const [name, { persisted, keyed }] of Object.entries(variants)) {
    await db.query(`DROP TABLE IF EXISTS sagas, effects;
      CREATE TABLE sagas (order_id uuid PRIMARY KEY, status text NOT NULL DEFAULT 'running', step int NOT NULL DEFAULT 0);
      CREATE TABLE effects (id bigserial PRIMARY KEY, order_id uuid NOT NULL, kind text NOT NULL, key text UNIQUE NOT NULL);`);
    for (let i = 0; i < KILLS; i++) {
      await new Promise((resolve) => {
        const worker = fork(fileURLToPath(import.meta.url), [name]);
        worker.on('message', () => setTimeout(() => worker.kill('SIGKILL'), 50 + Math.random() * 100));
        worker.on('exit', resolve);
      });
    }
    if (persisted) await recover(db, services(db, keyed));
    const { rows: [result] } = await db.query(`
      WITH o AS (
        SELECT order_id,
          count(*) FILTER (WHERE kind = 'reserve') AS reserved, count(*) FILTER (WHERE kind = 'release') AS released,
          count(*) FILTER (WHERE kind = 'charge') AS charged, count(*) FILTER (WHERE kind = 'refund') AS refunded,
          count(*) FILTER (WHERE kind = 'ship') AS shipped
        FROM effects GROUP BY order_id)
      SELECT count(*)::int AS orders,
        count(*) FILTER (WHERE shipped = 0 AND reserved > 0 AND released = 0)::int AS "stockHeldForNothing",
        count(*) FILTER (WHERE shipped = 0 AND charged > 0 AND refunded = 0)::int AS "chargedNotShippedNotRefunded",
        count(*) FILTER (WHERE charged > 1)::int AS "chargedTwice",
        count(*) FILTER (WHERE refunded > 1)::int AS "refundedTwice",
        count(*) FILTER (WHERE shipped > 1)::int AS "shippedTwice"
      FROM o`);
    console.log({ saga: name, kills: KILLS, ...result });
  }
  await db.end();
}
