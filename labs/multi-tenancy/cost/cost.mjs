/**
 * Who uses the shared database? Compares ways to split its cost between
 * tenants with the CPU time that each tenant really needed, and shows what a
 * noisy neighbour does to a small customer.
 */
import { execFileSync } from 'node:child_process';
import pg from 'pg';

const CONTAINER = process.env.NAME ?? 'mt-postgres';
const pool = new pg.Pool({ connectionString: 'postgresql://postgres:lab@127.0.0.1:55432/postgres', max: 20 });

/** Workload of each tenant: number of requests and the query behind one request. */
const WORKLOADS = {
  1: { label: 'many small reads', requests: 20000, sql: 'select * from orders where tenant_id = $1 and id = $2', extra: () => [1 + Math.floor(Math.random() * 1000)] },
  2: { label: 'lists of 200 rows', requests: 4000, sql: 'select * from orders where tenant_id = $1 order by created_at desc limit 200' },
  3: { label: 'a few reports', requests: 60, sql: 'select product, count(*), sum(amount), avg(amount) from orders where tenant_id = $1 group by product order by 3 desc' },
  4: { label: 'writes', requests: 4000, sql: "insert into orders (tenant_id, product, amount, body) values ($1, 1, 10, 'x')" },
};

/** Read the CPU time of the database container in milliseconds (cgroup v2, then v1). */
function databaseCpu() {
  const command = 'cat /sys/fs/cgroup/cpu.stat 2>/dev/null || cat /sys/fs/cgroup/cpuacct/cpuacct.usage';
  const out = execFileSync('docker', ['exec', CONTAINER, 'sh', '-c', command], { encoding: 'utf8' });
  const v2 = out.match(/usage_usec (\d+)/);
  return v2 ? Number(v2[1]) / 1e3 : Number(out) / 1e6;
}

/** Run a workload with a number of parallel clients and add its elapsed time to the meter. */
async function run(tenant, meter, parallel = 4) {
  const { requests, sql, extra = () => [] } = WORKLOADS[tenant];
  let left = requests;
  const client = async () => {
    while (left-- > 0) {
      const connection = await pool.connect(); // waiting for the pool does not count
      const start = performance.now();
      try { await connection.query(sql, [tenant, ...extra()]); } finally {
        connection.release();
        meter[tenant] = (meter[tenant] ?? 0) + performance.now() - start;
      }
    }
  };
  await Promise.all(Array.from({ length: parallel }, client));
}

/** Turn absolute values into percent of the sum. */
function share(values) {
  const sum = Object.values(values).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(values).map(([k, v]) => [k, `${((v / sum) * 100).toFixed(1)}%`]));
}

/** Create one million rows. Tenant 3 owns most of them. */
async function setup() {
  await pool.query(`
    drop table if exists orders;
    create table orders (id bigint generated always as identity, tenant_id int, product int, amount int,
      created_at timestamptz default clock_timestamp(), body text);
    insert into orders (tenant_id, product, amount, body)
      select case when g <= 100000 then 1 when g <= 200000 then 2 when g <= 900000 then 3 else 4 end, g % 500, g % 100, repeat('x', 100)
      from generate_series(1, 1000000) g;
    create index on orders (tenant_id, id); create index on orders (tenant_id, created_at);`);
  await pool.query('vacuum analyze orders');
}

/** Compare request count, rows stored and measured time with the real CPU time. */
async function allocation() {
  const cpu = {};
  for (const tenant of Object.keys(WORKLOADS)) {
    const before = databaseCpu();
    await run(tenant, {});
    cpu[tenant] = databaseCpu() - before;
  }
  const time = {};
  await Promise.all(Object.keys(WORKLOADS).map((tenant) => run(tenant, time)));
  const { rows } = await pool.query('select tenant_id, count(*)::int n from orders group by 1');
  const requests = Object.fromEntries(Object.entries(WORKLOADS).map(([k, w]) => [k, w.requests]));
  const columns = { requests: share(requests), rows: share(Object.fromEntries(rows.map((r) => [r.tenant_id, r.n]))), 'query time, all at once': share(time), 'real CPU, each alone': share(cpu) };
  console.table(Object.entries(WORKLOADS).map(([k, w]) => ({ tenant: w.label, ...Object.fromEntries(Object.entries(columns).map(([name, s]) => [name, s[k]])) })));
}

/** Allow each tenant a number of queries at the same time. Others wait in line. */
function limiter(max) {
  const waiting = [];
  let active = 0;
  return async (task) => {
    if (active >= max) await new Promise((resolve) => waiting.push(resolve)); // the slot is handed over
    else active += 1;
    try { return await task(); } finally {
      const next = waiting.shift();
      if (next) next(); else active -= 1;
    }
  };
}

/** Latency of a small tenant while a large one runs reports in parallel. */
async function neighbour(label, parallelReports, limit) {
  const slot = limiter(limit);
  let running = true;
  let reports = 0;
  const heavy = Array.from({ length: parallelReports }, async () => {
    while (running) await slot(async () => { await pool.query(WORKLOADS[3].sql, [3]); reports += 1; });
  });
  await new Promise((resolve) => setTimeout(resolve, 500));
  const latency = [];
  const started = performance.now();
  await Promise.all(Array.from({ length: 400 }, async (_, i) => {
    await new Promise((resolve) => setTimeout(resolve, i * 20));
    const start = performance.now();
    await pool.query(WORKLOADS[2].sql, [2]);
    latency.push(performance.now() - start);
  }));
  const seconds = (performance.now() - started) / 1000;
  running = false;
  const done = reports;
  await Promise.all(heavy);
  latency.sort((a, b) => a - b);
  const at = (p) => `${latency[Math.floor(latency.length * p)].toFixed(1)} ms`;
  console.log(`${label.padEnd(44)} median ${at(0.5).padStart(9)}  p95 ${at(0.95).padStart(9)}  reports per second ${(done / seconds).toFixed(1)}`);
}

await setup();
await allocation();
await neighbour('small customer alone', 0, 1);
await neighbour('large customer runs 30 reports at once', 30, 30);
await neighbour('large customer limited to 2 at once', 30, 2);
await pool.end();
