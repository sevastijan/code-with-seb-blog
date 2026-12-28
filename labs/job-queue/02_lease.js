/** Jobs that take 0.5 to 3 seconds with a lease of 1, 2 and 5 seconds, with and without renewal. 200 jobs, 20 workers, 4 workers disappear. */
import { pool, q, reset, fill, sleep } from "./db.js"; import { take, extend, complete } from "./jobs.js";
let s; const random = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
for (const [lease, renew] of [[1, false], [2, false], [5, false], [30, false], [1, true]]) { s = 11; await reset(); await fill(200); let runs = 0, late = 0, open = 200; const start = performance.now();
  const worker = async n => { let count = 0; while (open > 0) { const job = await take(lease); if (!job) { if (!(await q("select 1 from jobs where attempts < max_attempts or locked_until > now() limit 1")).length) return; await sleep(50); continue; } count++; runs++; if (n < 4 && count === 3) return; let beat; if (renew) beat = setInterval(() => extend(job, lease), lease * 1000 / 3); await sleep(500 + 2500 * (Number(job.id) * 7919 % 200) / 200); clearInterval(beat); if (await complete(job)) open--; else late++; } };
  await Promise.all(Array.from({ length: 20 }, (_, n) => worker(n))); console.log(`lease ${String(lease).padStart(2)} s${renew ? ", renewed" : "         "}  work done ${runs} times for 200 jobs  finished too late: ${late}  never finished: ${open}  end after ${((performance.now() - start) / 1000).toFixed(1)} s`); }
await pool.end();
