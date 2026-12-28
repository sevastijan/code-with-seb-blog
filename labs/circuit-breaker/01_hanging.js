/** An app with 50 worker slots. Half of its requests need a dependency that hangs from second 2 to second 8. Timeout: 1 second. */
import { CircuitBreaker, CircuitOpenError } from "./breaker.js";
const sleep = ms => new Promise(f => setTimeout(f, ms)), pct = (a, p) => a.sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0;
async function scenario(name, breaker) {
  const t0 = Date.now(), broken = () => { const t = Date.now() - t0; return t > 2000 && t < 8000; };
  let free = 50, sent = 0; const queue = [], out = { healthy: [], dependent: [] }; let quick = 0, served = 0, firstOk = 0;
  const slot = async f => { if (free > 0) free--; else await new Promise(r => queue.push(r)); try { return await f(); } finally { const next = queue.shift(); if (next) next(); else free++; } };
  const dependency = async () => { sent++; if (!broken()) return sleep(30); await sleep(1000); throw new Error("timeout"); };
  const one = async kind => { const s = Date.now(), during = broken(); await slot(async () => { if (kind === "healthy") return sleep(10); try { await (breaker ? breaker.run(dependency) : dependency()); served++; if (s - t0 > 8000 && !firstOk) firstOk = Date.now() - t0; } catch (e) { if (e instanceof CircuitOpenError) quick++; } }); if (during) out[kind].push(Date.now() - s); };
  const all = []; while (Date.now() - t0 < 12000) { for (let i = 0; i < 2; i++) { all.push(one("healthy"), one("dependent")); } await sleep(10); } await Promise.all(all);
  console.log(`${name.padEnd(16)} during the outage: unrelated requests median ${pct(out.healthy, .5)} ms, p99 ${pct(out.healthy, .99)} ms; dependent median ${pct(out.dependent, .5)} ms; refused at once ${quick}; dependency works again for users after ${firstOk - 8000} ms`);
}
await Promise.all([scenario("no breaker", null), scenario("with breaker", new CircuitBreaker({ windowMs: 2000, openMs: 1000 }))]);
