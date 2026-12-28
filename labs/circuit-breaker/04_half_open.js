/** Checks for breaker.js with a fake clock. */
import assert from "node:assert/strict"; import { CircuitBreaker, CircuitOpenError } from "./breaker.js";
let now = 1000; const b = new CircuitBreaker({ now: () => now, isFailure: e => e.status >= 500 }), bad = s => async () => { throw Object.assign(new Error("x"), { status: s }); }, quiet = p => p.catch(e => e);
for (let i = 0; i < 50; i++) await quiet(b.run(bad(400))); assert.equal(b.state, "closed");
now += 20_000; for (let i = 0; i < 10; i++) await quiet(b.run(bad(500))); assert.equal(b.state, "open");
let reached = 0; const slow = async () => { reached++; await new Promise(f => setTimeout(f, 20)); return "ok"; };
assert.ok(await quiet(b.run(slow)) instanceof CircuitOpenError); assert.equal(reached, 0); now += 10_000; assert.equal(b.state, "half-open");
const r = await Promise.all(Array.from({ length: 100 }, () => quiet(b.run(slow)))); assert.equal(reached, 1); assert.equal(r.filter(x => x === "ok").length, 1); assert.equal(b.state, "closed");
for (let i = 0; i < 10; i++) await quiet(b.run(bad(500))); now += 10_000; await quiet(b.run(bad(503))); assert.equal(b.state, "open");
console.log("half-open lets through", reached, "of 100; all checks passed");
