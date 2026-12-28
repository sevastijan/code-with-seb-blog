/** Delay from commit to pickup: polling at three intervals, and LISTEN/NOTIFY. */
import { openPool, percentile, sleep } from './lib.mjs';

const EVENTS = 300;
const pool = openPool(5);

async function run(name, { pollMs, notify }) {
  await pool.query(`DROP TABLE IF EXISTS outbox;
    CREATE TABLE outbox (id bigserial PRIMARY KEY, created_at timestamptz NOT NULL DEFAULT clock_timestamp(), published_at timestamptz);
    CREATE INDEX ON outbox (id) WHERE published_at IS NULL;`);
  const listener = await pool.connect();
  let wake = () => {};
  if (notify) {
    listener.on('notification', () => wake());
    await listener.query('LISTEN outbox');
  }
  const delays = [];
  let running = true;
  let polls = 0;
  const relay = (async () => {
    while (running) {
      const woken = new Promise((resolve) => { wake = resolve; });
      polls++;
      const { rows } = await pool.query('UPDATE outbox SET published_at = clock_timestamp() WHERE published_at IS NULL RETURNING extract(epoch FROM published_at - created_at)::float8 * 1000 AS ms');
      delays.push(...rows.map((r) => r.ms));
      if (!rows.length) await Promise.race([sleep(pollMs), woken]);
    }
  })();
  const started = performance.now();
  for (let i = 0; i < EVENTS; i++) {
    await pool.query(notify ? 'WITH e AS (INSERT INTO outbox DEFAULT VALUES) SELECT pg_notify(\'outbox\', \'\')' : 'INSERT INTO outbox DEFAULT VALUES');
    await sleep(Math.random() * 60);
  }
  await sleep(pollMs > 1000 ? 200 : pollMs + 100);
  running = false;
  wake();
  await relay;
  console.log({ name, events: delays.length, p50ms: percentile(delays, 50).toFixed(1), p99ms: percentile(delays, 99).toFixed(1), pollsPerSecond: Math.round(polls / ((performance.now() - started) / 1000)) });
  listener.removeAllListeners('notification');
  await listener.query('UNLISTEN *');
  listener.release();
}

await run('poll every 1000 ms', { pollMs: 1000 });
await run('poll every 100 ms', { pollMs: 100 });
await run('poll every 10 ms', { pollMs: 10 });
await run('NOTIFY, plus a poll every 5 s', { pollMs: 5000, notify: true });
await pool.end();
