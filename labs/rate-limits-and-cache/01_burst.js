/** What is the most a client can get through in any window of the limit's length? Limit: 100 per 2 seconds. */
import { createClient } from "redis"; import { FIXED, SLIDING_LOG, TOKEN_BUCKET } from "./limiters.js";
const r = await createClient({ url: "redis://127.0.0.1:6399" }).connect(); const LIMIT = 100, WINDOW = 2000, sleep = ms => new Promise(f => setTimeout(f, ms));
const run = (script, key, args) => r.eval(script, { keys: [key], arguments: args.map(String) }).then(v => (Array.isArray(v) ? v[0] : v) === 1);
const algos = { "fixed window": k => run(FIXED, k, [LIMIT, WINDOW]), "sliding log": (k, i) => run(SLIDING_LOG, k, [LIMIT, WINDOW, i]),
  "bucket, capacity 100": k => run(TOKEN_BUCKET, k, [100, LIMIT / WINDOW * 1000, 1]), "bucket, capacity 10": k => run(TOKEN_BUCKET, k, [10, LIMIT / WINDOW * 1000, 1]) };
const worst = times => Math.max(...times.map((t, i) => times.filter(u => u >= t && u < t + WINDOW).length));
await Promise.all(Object.entries(algos).map(async ([name, take], a) => {
  for (const pattern of ["edge", "greedy"]) {
    const key = `b:${a}:${pattern}`, ok = []; let i = 0; await r.del(key); const t0 = performance.now();
    const burst = async n => { const res = await Promise.all(Array.from({ length: n }, () => take(key, i++))); const t = performance.now() - t0; res.forEach(x => x && ok.push(t)); };
    if (pattern === "edge") { await burst(1); await sleep(1850); await burst(99); await sleep(250); await burst(150); } else while (performance.now() - t0 < 6000) { await burst(5); await sleep(8); }
    console.log(`${name.padEnd(22)} ${pattern.padEnd(7)} allowed ${String(ok.length).padStart(3)}, most in any ${WINDOW} ms: ${worst(ok)}`);
  }
})); await r.close();
