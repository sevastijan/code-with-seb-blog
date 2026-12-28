/** Three ways to take the next job, with 20 workers and 5,000 jobs. */
import { pool, q, reset, fill } from "./db.js";
const ways = {
  "select, then update": async () => { const [j] = await q("select id from jobs where locked_until is null order by run_at, id limit 1"); if (!j) return null; await q("update jobs set locked_until = now() + interval '1 minute' where id = $1", [j.id]); return j.id; },
  "for update": async () => (await q("update jobs set locked_until = now() + interval '1 minute' where id = (select id from jobs where locked_until is null order by run_at, id limit 1 for update) and locked_until is null returning id"))[0]?.id ?? ((await q("select 1 from jobs where locked_until is null limit 1")).length ? undefined : null),
  "for update skip locked": async () => (await q("update jobs set locked_until = now() + interval '1 minute' where id = (select id from jobs where locked_until is null order by run_at, id limit 1 for update skip locked) returning id"))[0]?.id ?? null,
};
const N = 5000; for (const [name, take] of Object.entries(ways)) { await reset(); await fill(N); await q("analyze jobs"); const seen = []; let empty = 0; const start = performance.now(); let stop = false; setTimeout(() => { stop = true; }, 20_000).unref();
  await Promise.all(Array.from({ length: 20 }, async () => { for (;;) { const id = await take(); if (id === null || stop) return; if (id === undefined) { empty++; continue; } seen.push(id); } })); const s = (performance.now() - start) / 1000; console.log(`${name.padEnd(24)} ${(new Set(seen).size / s).toFixed(0).padStart(6)} jobs/s  taken twice or more: ${seen.length - new Set(seen).size}  went home without a job: ${empty}`); }
await pool.end();
