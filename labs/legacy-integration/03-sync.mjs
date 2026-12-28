/**
 * Keeps a new table in step with an old one while the application writes.
 * Compares four ways, then counts the rows that differ at the end.
 */
import pg from 'pg';

const OLD = process.env.LAB_OLD_DB ?? 'postgresql://postgres@127.0.0.1:5544/a';
const NEW = process.env.LAB_NEW_DB ?? 'postgresql://postgres@127.0.0.1:5544/b';
const ORDERS = Number(process.env.ORDERS ?? 2000);
const BATCH = 200;
const UPDATES = 20_000;
const WORKERS = 20;
const FAILURE = 0.001;
const run = Date.now().toString(36);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pick = () => 1 + Math.floor(Math.random() * ORDERS);

let scenario = 0;

/** Opens both databases in a schema that no earlier run has used. */
async function open() {
  const schema = `sync_${run}_${scenario++}`;
  const connect = (connectionString) => new pg.Pool({ connectionString, max: WORKERS + 2, options: `-c search_path=${schema}` });
  const [before, after] = [connect(OLD), connect(NEW)];
  await before.query(`CREATE SCHEMA ${schema}`);
  await after.query(`CREATE SCHEMA ${schema}`);
  await before.query(`CREATE TABLE orders (id int PRIMARY KEY, amount int NOT NULL, version bigint NOT NULL DEFAULT 1);
    INSERT INTO orders (id, amount) SELECT n, n FROM generate_series(1, ${ORDERS}) n`);
  await after.query('CREATE TABLE orders (id int PRIMARY KEY, amount int NOT NULL, version bigint NOT NULL)');
  return { before, after };
}

const updateOld = (db, id, amount) =>
  db.query('UPDATE orders SET amount = $2, version = version + 1 WHERE id = $1 RETURNING *', [id, amount]).then((r) => r.rows[0]);

/** Writes a row without a look at what is there. */
const overwrite = (db, row) => db.query(
  `INSERT INTO orders (id, amount, version) VALUES ($1, $2, $3)
   ON CONFLICT (id) DO UPDATE SET amount = excluded.amount, version = excluded.version`, [row.id, row.amount, row.version]);

/** Writes a row only when it is newer than the one that is there. */
const overwriteOlder = (db, row) => db.query(
  `INSERT INTO orders (id, amount, version) VALUES ($1, $2, $3)
   ON CONFLICT (id) DO UPDATE SET amount = excluded.amount, version = excluded.version
     WHERE orders.version < excluded.version`, [row.id, row.amount, row.version]);

/** Copies all old rows in batches while updates go on. */
async function backfill({ before, after }, write) {
  for (let from = 0; from < ORDERS; from += BATCH) {
    const { rows } = await before.query('SELECT * FROM orders WHERE id > $1 AND id <= $2', [from, from + BATCH]);
    await sleep(20);
    await Promise.all(rows.map((row) => write(after, row)));
  }
}

/** Random updates from many workers. `mirror` copies one update to the new side. */
async function traffic({ before }, mirror) {
  let left = UPDATES;
  await Promise.all(Array.from({ length: WORKERS }, async () => {
    while (left-- > 0) {
      const row = await updateOld(before, pick(), Math.floor(Math.random() * 1e6));
      await mirror(row);
    }
  }));
}

/** The second write of a dual write. Once in a thousand times it never happens. */
const mirrorWith = (after, write) => async (row) => {
  await sleep(Math.random() * 3);
  if (Math.random() < FAILURE) return;
  await write(after, row);
};

const scenarios = {
  'write twice, copy old rows': async (dbs) => {
    await Promise.all([traffic(dbs, mirrorWith(dbs.after, overwrite)), backfill(dbs, overwrite)]);
  },
  'write twice, copy old rows, compare versions': async (dbs) => {
    await Promise.all([traffic(dbs, mirrorWith(dbs.after, overwriteOlder)), backfill(dbs, overwriteOlder)]);
  },
  'trigger notes the id, a worker copies the row': async (dbs) => {
    const { before, after } = dbs;
    await before.query(`CREATE TABLE changed (seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, id int NOT NULL);
      CREATE FUNCTION note_change() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO changed (id) VALUES (NEW.id); RETURN NEW; END $$;
      CREATE TRIGGER note_change AFTER INSERT OR UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION note_change()`);
    let running = true;
    const worker = (async () => {
      for (;;) {
        const stopping = !running;
        const client = await before.connect();
        let count = 0;
        try {
          await client.query('BEGIN');
          const { rows } = await client.query('DELETE FROM changed WHERE seq IN (SELECT seq FROM changed ORDER BY seq LIMIT 500 FOR UPDATE SKIP LOCKED) RETURNING id');
          count = rows.length;
          if (count && Math.random() >= 0.05) {
            const current = await client.query('SELECT * FROM orders WHERE id = ANY($1)', [[...new Set(rows.map((r) => r.id))]]);
            await Promise.all(current.rows.map((row) => overwriteOlder(after, row)));
            await client.query('COMMIT');
          } else {
            await client.query('ROLLBACK');
          }
        } finally {
          client.release();
        }
        if (!count && stopping) return;
        if (!count) await sleep(5);
      }
    })();
    await Promise.all([traffic(dbs, async () => {}), backfill(dbs, overwriteOlder)]);
    running = false;
    await worker;
  },
};

console.log(['way', 'rows that differ', 'missing in the new table', 'seconds'].join('\t'));
for (const [name, work] of Object.entries(scenarios)) {
  const dbs = await open();
  const start = performance.now();
  await work(dbs);
  const seconds = (performance.now() - start) / 1000;
  const [old, fresh] = await Promise.all([dbs.before, dbs.after].map((db) => db.query('SELECT id, amount FROM orders').then((r) => new Map(r.rows.map((row) => [row.id, row.amount])))));
  const differ = [...old].filter(([id, amount]) => fresh.has(id) && fresh.get(id) !== amount).length;
  const missing = [...old].filter(([id]) => !fresh.has(id)).length;
  console.log([name, differ, missing, seconds.toFixed(1)].join('\t'));
  await Promise.all([dbs.before.end(), dbs.after.end()]);
}
