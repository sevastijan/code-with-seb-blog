/**
 * Three-year cost of a support assistant: buy it for a price per solved
 * conversation, or build it. All values except the list price are assumptions.
 * Replace them with your own.
 */
const MONTHS = 36;
const BASE = {
  pricePerOutcome: 0.99, // list price of Fin, https://fin.ai/pricing, 2026-12-28
  buySetupDays: 5,
  buyDaysPerMonth: 0.5,
  buildDays: 40,
  buildDaysPerMonth: 3,
  dayRate: 600,
  hostingPerMonth: 200,
  modelCostPerOutcome: 0.03, // two answered questions for one solved conversation, with some repeats
};

/** Total cost of buying for a number of solved conversations a month. */
const buy = (n, a) => a.buySetupDays * a.dayRate + MONTHS * (a.buyDaysPerMonth * a.dayRate + n * a.pricePerOutcome);
/** Total cost of building and running it. */
const build = (n, a) => a.buildDays * a.dayRate + MONTHS * (a.buildDaysPerMonth * a.dayRate + a.hostingPerMonth + n * a.modelCostPerOutcome);
/** Solved conversations a month at which both cost the same. */
const breakEven = (a) => (build(0, a) - buy(0, a)) / (MONTHS * (a.pricePerOutcome - a.modelCostPerOutcome));

console.table([500, 1000, 2000, 3000, 5000, 10000].map((n) => ({ 'solved per month': n, buy: Math.round(buy(n, BASE)), build: Math.round(build(n, BASE)) })));
const parts = { 'first version': BASE.buildDays * BASE.dayRate, upkeep: MONTHS * BASE.buildDaysPerMonth * BASE.dayRate, hosting: MONTHS * BASE.hostingPerMonth, 'model (3,000 a month)': MONTHS * 3000 * BASE.modelCostPerOutcome };
const sum = Object.values(parts).reduce((a, b) => a + b, 0);
console.table(Object.fromEntries(Object.entries(parts).map(([k, v]) => [k, { usd: Math.round(v), share: `${Math.round((v / sum) * 100)}%` }])));

console.log(`break-even: ${Math.round(breakEven(BASE))} solved conversations a month`);
console.table(Object.fromEntries(['buildDays', 'buildDaysPerMonth', 'dayRate', 'hostingPerMonth', 'modelCostPerOutcome', 'pricePerOutcome'].map((key) => [key, {
  half: Math.round(breakEven({ ...BASE, [key]: BASE[key] / 2 })), base: Math.round(breakEven(BASE)), double: Math.round(breakEven({ ...BASE, [key]: BASE[key] * 2 })),
}])));
