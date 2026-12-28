/** Checks for rerank-or-keep.js, and response times with a reranker that is sometimes slow. */
import assert from "node:assert/strict"; import { setTimeout as sleep } from "node:timers/promises"; import { rerankOrKeep } from "./rerank-or-keep.js";
const results = Array.from({ length: 30 }, (_, i) => ({ id: i, text: `t${i}` })); const ids = r => r.map(x => x.id); const skipped = []; const base = { keep: 3, limitMs: 50, onSkip: e => skipped.push(e.name) };
const byIndex = async (_, t) => t.map((_, i) => i);
assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: byIndex })), [19, 18, 17]); assert.equal(skipped.length, 0);
assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: async () => { throw new Error("down"); } })), [0, 1, 2]);
assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: async () => [1, 2] })), [0, 1, 2]);
assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: async (_, t) => t.map(() => NaN) })), [0, 1, 2]);
const s = performance.now(); assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: async (_, t) => { await sleep(500); throw new Error("late"); } })), [0, 1, 2]); assert.ok(performance.now() - s < 100); await sleep(520);
let unhandled = 0; process.on("unhandledRejection", () => unhandled++); assert.deepEqual(ids(await rerankOrKeep("q", results, { ...base, score: () => { throw new Error("sync"); } })), [0, 1, 2]); await sleep(120); assert.equal(unhandled, 0); skipped.splice(-1, 1);
assert.deepEqual(await rerankOrKeep("q", [], { ...base, score: byIndex }), []); assert.equal(skipped.length, 4); assert.equal(skipped.at(-1), "TimeoutError"); console.log("all checks passed");
let n = 0; const slow = async (_, t, signal) => { const ms = n++ % 20 === 0 ? 3000 : 200; await sleep(ms, undefined, { signal }); return t.map((_, i) => -i); };
for (const [label, limitMs] of [["no limit", 60_000], ["limit 400 ms", 400]]) { n = 0; let skips = 0; const times = await Promise.all(Array.from({ length: 200 }, async () => { const s = performance.now(); await rerankOrKeep("q", results, { score: slow, limitMs, onSkip: () => skips++ }); return performance.now() - s; })); times.sort((a, b) => a - b); console.log(`${label.padEnd(14)} median ${times[100].toFixed(0)} ms, 99th percentile ${times[197].toFixed(0)} ms, without reranking ${skips} of 200`); } process.exit(0);
