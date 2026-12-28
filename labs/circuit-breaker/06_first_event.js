/** Checks the first-event deadline with a fake streaming client. */
import assert from "node:assert/strict"; import { CircuitBreaker } from "./breaker.js"; import { startStream, isFailure } from "./llm.js";
const sleep = (ms, signal) => new Promise((ok, no) => { const t = setTimeout(ok, ms); signal?.addEventListener("abort", () => { clearTimeout(t); no(signal.reason); }); });
const client = delay => ({ messages: { create: async (_, { signal }) => (async function* () { await sleep(delay, signal); yield "a"; await sleep(80, signal); yield "b"; })() } });
const read = async s => { const out = []; for await (const e of s) out.push(e); return out.join(""); };
assert.equal(await read(await startStream(client(10), {}, 50)), "ab");
const e = await startStream(client(500), {}, 50).catch(e => e); assert.equal(e.name, "FirstEventTimeout"); assert.equal(isFailure(e), true);
for (const [status, want] of [[400, false], [401, false], [429, false], [500, true], [529, true]]) assert.equal(isFailure({ status }), want);
const b = new CircuitBreaker({ minCalls: 3, isFailure }); for (let i = 0; i < 3; i++) await b.run(() => startStream(client(500), {}, 20)).catch(() => {}); assert.equal(b.state, "open"); console.log("first event deadline and error rules: all checks passed");
