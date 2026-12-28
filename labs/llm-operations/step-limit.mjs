/**
 * What a limit on steps does to cost and to solved tasks.
 *
 * Each step of an agent solves the task with a fixed chance. A share of tasks can
 * never be solved, and the agent works on them until something stops it. The history
 * grows with each step, so later steps cost more. All rates are assumptions.
 */
const TASKS = 100_000;
const IMPOSSIBLE = 0.08;
const SOLVE_PER_STEP = 0.22;
const HARD_CAP = 60;
const TOKENS = { base: 4_000, perStep: 1_500, output: 300 };
/** USD, a person takes over a task the agent did not solve. */
const HANDOVER = 4;
const USD_PER_MTOK = { input: 2, output: 10 };

/** Seeded generator, so that the numbers in the article can be repeated. */
function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} step counted from 1 @returns {number} USD */
const stepCost = (step) => ((TOKENS.base + TOKENS.perStep * (step - 1)) * USD_PER_MTOK.input + TOKENS.output * USD_PER_MTOK.output) / 1e6;

/** Simulates all tasks with the same random numbers for every limit. */
function simulate(limit) {
  const next = random(7);
  const costs = [];
  let solved = 0;
  for (let t = 0; t < TASKS; t++) {
    const impossible = next() < IMPOSSIBLE;
    // Step at which the task would be solved, drawn once.
    const needed = impossible ? Infinity : Math.ceil(Math.log(1 - next()) / Math.log(1 - SOLVE_PER_STEP)) || 1;
    const steps = Math.min(needed, limit);
    let cost = 0;
    for (let s = 1; s <= steps; s++) cost += stepCost(s);
    costs.push(cost);
    if (needed <= limit) solved++;
  }
  const total = costs.reduce((a, b) => a + b, 0);
  const sorted = costs.toSorted((a, b) => b - a);
  return {
    limit,
    'solved %': +(100 * solved / TASKS).toFixed(1),
    'mean cost': +(total / TASKS).toFixed(3),
    'median cost': +sorted[TASKS / 2].toFixed(3),
    'cost per solved task': +(total / solved).toFixed(3),
    'with a person for the rest, per task': +(total / TASKS + (1 - solved / TASKS) * HANDOVER).toFixed(2),
    'share of the most expensive 10% of runs': `${(100 * sorted.slice(0, TASKS / 10).reduce((a, b) => a + b, 0) / total).toFixed(0)}%`,
  };
}

console.table([HARD_CAP, 30, 20, 15, 10, 5].map(simulate));
