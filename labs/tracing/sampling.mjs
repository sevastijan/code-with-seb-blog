/**
 * Which failed runs survive sampling?
 *
 * Simulates 100,000 agent runs and compares head sampling (decide at the start)
 * with tail sampling (decide when the run is finished). Rates are assumptions.
 */
const RUNS = 100_000;
const RATES = { error: 0.01, wrongAnswer: 0.02 };
/** Share of wrong answers that leave a signal, such as a thumbs down or a handover to a person. */
const SIGNALLED = 0.25;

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

const next = random(28);
/** Log-normal cost in USD with a median of 0.02, so a few runs are very expensive. */
const cost = () => 0.02 * Math.exp(Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()));
const runs = Array.from({ length: RUNS }, () => {
  const roll = next();
  const kind = roll < RATES.error ? 'error' : roll < RATES.error + RATES.wrongAnswer ? 'wrong' : 'ok';
  return { kind, signalled: kind === 'wrong' && next() < SIGNALLED, cost: cost() };
});

const COST_LIMIT = 0.2;
/** Each policy returns the probability of keeping a finished run. */
const policies = {
  'head 10%': () => 0.1,
  'tail: errors + 5%': (r) => (r.kind === 'error' ? 1 : 0.05),
  'tail: errors, signals, cost + 5%': (r) => (r.kind === 'error' || r.signalled || r.cost > COST_LIMIT ? 1 : 0.05),
};

const share = (list, test) => list.filter(test).length;
const table = {};
for (const [name, policy] of Object.entries(policies)) {
  const kept = runs.map((r) => ({ ...r, p: policy(r) })).filter((r) => next() < r.p);
  const weight = (test) => kept.filter(test).reduce((sum, r) => sum + 1 / r.p, 0);
  table[name] = {
    'kept %': +(100 * kept.length / RUNS).toFixed(1),
    'errors kept %': +(100 * share(kept, (r) => r.kind === 'error') / share(runs, (r) => r.kind === 'error')).toFixed(0),
    'wrong answers kept %': +(100 * share(kept, (r) => r.kind === 'wrong') / share(runs, (r) => r.kind === 'wrong')).toFixed(0),
    'over cost limit kept %': +(100 * share(kept, (r) => r.cost > COST_LIMIT) / share(runs, (r) => r.cost > COST_LIMIT)).toFixed(0),
    'naive error rate %': +(100 * share(kept, (r) => r.kind === 'error') / kept.length).toFixed(2),
    'weighted error rate %': +(100 * weight((r) => r.kind === 'error') / weight(() => true)).toFixed(2),
  };
}
console.log(`true error rate ${(100 * share(runs, (r) => r.kind === 'error') / RUNS).toFixed(2)}%, wrong answers ${(100 * share(runs, (r) => r.kind === 'wrong') / RUNS).toFixed(2)}%, over cost limit ${(100 * share(runs, (r) => r.cost > COST_LIMIT) / RUNS).toFixed(2)}%`);
console.table(table);
