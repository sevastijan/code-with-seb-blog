/**
 * Sixteen writers fill an outbox while one relay reads it with different
 * "what is new?" queries. Counts events the relay never saw.
 */
import { inTransaction, openPool, percentile, sleep } from './lib.mjs';

const WRITERS = 16;
const EVENTS = Number(process.env.EVENTS ?? 20000);
const POLL_MS = 5;

/** Every reader returns the next batch, and remembers its own position. */
const readers = {
  'id > last id': () => {
    let last = '0';
    return async (db) => {
      const { rows } = await db.query('SELECT id, created_at FROM outbox WHERE id > $1 ORDER BY id LIMIT 500', [last]);
      if (rows.length) last = rows.at(-1).id;
      return rows;
    };
  },
  'created_at > last created_at': () => {
    let last = '-infinity';
    return async (db) => {
      const { rows } = await db.query(
        'SELECT id, created_at, created_at::text AS cursor FROM outbox WHERE created_at > $1::timestamptz ORDER BY created_at LIMIT 500', [last]);
      if (rows.length) last = rows.at(-1).cursor;
      return rows;
    };
  },
  '(xid, id) below the oldest running transaction': () => {
    let xid = '0';
    let id = '0';
    return async (db) => {
      const { rows } = await db.query(
        `SELECT id, xid::text, created_at FROM outbox
         WHERE (xid, id) > ($1::xid8, $2::bigint) AND xid < pg_snapshot_xmin(pg_current_snapshot())
         ORDER BY xid, id LIMIT 500`, [xid, id]);
      if (rows.length) ({ xid, id } = rows.at(-1));
      return rows;
    };
  },
  'published_at IS NULL': () => (db) =>
    inTransaction(db, async (tx) => {
      const { rows } = await tx.query(
        'SELECT id, created_at FROM outbox WHERE published_at IS NULL ORDER BY id LIMIT 500 FOR UPDATE SKIP LOCKED');
      await tx.query('UPDATE outbox SET published_at = now() WHERE id = ANY($1)', [rows.map((r) => r.id)]);
      return rows;
    }),
};

/** Writes events in transactions that stay open for a random time up to `openMs` after the insert. */
const writer = async (pool, total, openMs) => {
  for (let i = 0; i < total; i++) {
    await inTransaction(pool, async (tx) => {
      await tx.query('INSERT INTO outbox DEFAULT VALUES');
      if (openMs) await sleep(Math.random() * openMs);
    });
  }
};

async function run(name, { openMs = 10, blockerMs = 0 } = {}) {
  const pool = openPool(WRITERS + 3);
  await pool.query(`DROP TABLE IF EXISTS outbox;
    CREATE TABLE outbox (
      id bigserial PRIMARY KEY,
      xid xid8 NOT NULL DEFAULT pg_current_xact_id(),
      created_at timestamptz NOT NULL DEFAULT clock_timestamp(),
      published_at timestamptz);
    CREATE INDEX ON outbox (xid, id);
    CREATE INDEX ON outbox (created_at);
    CREATE INDEX ON outbox (id) WHERE published_at IS NULL;`);
  const next = readers[name]();
  const seen = new Set();
  const delays = [];
  let writing = true;
  const relay = (async () => {
    for (let idle = 0; idle < 20; ) {
      const rows = await next(pool);
      const now = Date.now();
      for (const row of rows) {
        seen.add(row.id);
        delays.push(now - row.created_at.getTime());
      }
      if (!rows.length) await sleep(POLL_MS);
      idle = rows.length || writing ? 0 : idle + 1;
    }
  })();
  // An unrelated transaction that has an id and stays open, like a slow report or a migration.
  const blocker = blockerMs && inTransaction(pool, async (tx) => {
    await tx.query('SELECT pg_current_xact_id()');
    await sleep(blockerMs);
  });
  await Promise.all(Array.from({ length: WRITERS }, () => writer(pool, EVENTS / WRITERS, openMs)));
  await blocker;
  writing = false;
  await relay;
  const { rows: [{ total }] } = await pool.query('SELECT count(*)::int AS total FROM outbox');
  console.log({
    query: name, openMs, otherTransactionOpenMs: blockerMs, events: total, missed: total - seen.size,
    delayP50ms: percentile(delays, 50), delayP99ms: percentile(delays, 99), delayMaxMs: percentile(delays, 100),
  });
  await pool.end();
}

for (const name of Object.keys(readers)) {
  await run(name, { openMs: 0 });
  await run(name);
}
await run('(xid, id) below the oldest running transaction', { blockerMs: 5000 });
await run('published_at IS NULL', { blockerMs: 5000 });
