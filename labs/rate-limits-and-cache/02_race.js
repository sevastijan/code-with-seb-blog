/** 300 requests at once from 20 connections against a limit of 100. */
import { createClient } from "redis"; import { TOKEN_BUCKET, FIXED } from "./limiters.js";
const cs = await Promise.all(Array.from({ length: 20 }, () => createClient({ url: "redis://127.0.0.1:6399" }).connect()));
const naive = async (c, k) => { const n = Number(await c.get(k)) || 0; if (n >= 100) return false; await c.set(k, n + 1); return true; };
const lua = async (c, k) => (await c.eval(TOKEN_BUCKET, { keys: [k], arguments: ["100", "0.001", "1"] }))[0] === 1;
for (const [name, f] of [["GET then SET", naive], ["Lua token bucket", lua]]) { const out = [];
  for (let run = 0; run < 5; run++) { const k = `r:${name}:${run}`; await cs[0].del(k); out.push((await Promise.all(Array.from({ length: 300 }, (_, i) => f(cs[i % 20], k)))).filter(Boolean).length); }
  console.log(name.padEnd(18), "allowed", out.join(" ")); }
const c = cs[0], t = []; for (let i = 0; i < 3000; i++) { const s = performance.now(); await lua(c, "lat"); t.push(performance.now() - s); } t.sort((a, b) => a - b);
console.log(`latency on localhost: median ${t[1500].toFixed(2)} ms, p99 ${t[2970].toFixed(2)} ms`); await Promise.all(cs.map(c => c.close()));
