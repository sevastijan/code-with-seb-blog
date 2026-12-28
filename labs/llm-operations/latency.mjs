/** Slow tasks from normal calls: p50 and p95 of a whole task made of several model calls in a row. */
const N = 200_000;
let state = 11;
/** Seeded generator (mulberry32), so that the numbers can be repeated. */
const next = () => {
  state = (state + 0x6d2b79f5) >>> 0;
  let t = Math.imul(state ^ (state >>> 15), 1 | state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** Assumption: a call takes 2 s in the median, and 3% of calls are ten seconds slower (a retry or a busy provider). */
const call = () => 2 * Math.exp(0.35 * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next())) + (next() < 0.03 ? 10 : 0);
const at = (sorted, q) => +sorted[Math.floor(q * sorted.length)].toFixed(1);

console.table([1, 3, 6, 12].map((calls) => {
  const slow = 1 - 0.97 ** calls;
  const times = Float64Array.from({ length: N }, () => { let s = 0; for (let i = 0; i < calls; i++) s += call(); return s; }).sort();
  return { calls, 'p50 s': at(times, 0.5), 'p95 s': at(times, 0.95), 'tasks with a slow call %': +(100 * slow).toFixed(0) };
}));
