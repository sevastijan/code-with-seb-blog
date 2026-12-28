/** Checks for retry.js. */
import assert from "node:assert/strict"; import { retry, RetryBudget } from "./retry.js";
const failing = (status, extra) => { let n = 0; const f = async () => { n++; throw Object.assign(new Error("x"), { status, ...extra }); }; return { f, n: () => n }; }, quiet = p => p.catch(e => e), timed = async p => { const s = Date.now(); await quiet(p); return Date.now() - s; }, fast = { baseMs: 5, attemptMs: 200, totalMs: 1000 };
const keep = setInterval(() => {}, 1000);
let c = failing(503); await quiet(retry(c.f, fast)); assert.equal(c.n(), 3); c = failing(400); await quiet(retry(c.f, fast)); assert.equal(c.n(), 1);
let k = 0; assert.equal(await retry(async () => { if (++k < 3) throw Object.assign(new Error(), { status: 500 }); return "ok"; }, fast), "ok");
c = failing(429, { retryAfterMs: 100 }); assert.ok(await timed(retry(c.f, fast)) >= 195); c = failing(429, { retryAfterMs: 60_000 }); assert.ok(await timed(retry(c.f, fast)) < 50); assert.equal(c.n(), 1);
const hang = signal => new Promise((_, no) => signal.addEventListener("abort", () => no(signal.reason))); const t1 = await timed(retry(hang, { attempts: 10, baseMs: 1, attemptMs: 100, totalMs: 350 })); assert.ok(t1 >= 300 && t1 < 420, String(t1)); let tries = 0; await quiet(retry(s => { tries++; return hang(s); }, { attempts: 3, baseMs: 1, attemptMs: 50, totalMs: 1000 })); assert.equal(tries, 3);
const budget = new RetryBudget(); let sent = 0; for (let i = 0; i < 200; i++) await quiet(retry(async () => { sent++; throw Object.assign(new Error(), { status: 503 }); }, { baseMs: 0, budget })); console.log("200 failing requests: with budget", sent, "calls, without 600"); assert.ok(sent < 235);
const slow = new RetryBudget({ maxRetries: 1 }); assert.ok(slow.take()); for (let i = 0; i < 9; i++) slow.onRequest(); assert.ok(!slow.take()); slow.onRequest(); assert.ok(slow.take());
clearInterval(keep); console.log("all checks passed");
