/** Simulated canaries: how many answers a check needs, and what repeated checks do. */

/** Seeded random numbers, so that every run prints the same table. */
const generator = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const random = generator(42);

const BASELINE = 0.08; // share of bad answers in the current version
const RUNS = 4000;
const Z = 1.645; // one-sided test, 5% false alarms

/** z value of the difference between the canary and a large baseline group. */
const zScore = (bad, n, baseBad, baseN) => {
  const pooled = (bad + baseBad) / (n + baseN);
  const error = Math.sqrt(pooled * (1 - pooled) * (1 / n + 1 / baseN));
  return error ? (bad / n - baseBad / baseN) / error : 0;
};

/** Count bad answers among n. */
const draw = (n, rate) => { let bad = 0; for (let i = 0; i < n; i++) if (random() < rate) bad++; return bad; };

/** Canary answers needed to notice a rise in four of five cases, with 19 baseline answers for each. */
const needed = (worse) => {
  const ratio = 19;
  const pooled = (worse + ratio * BASELINE) / (1 + ratio);
  const a = Z * Math.sqrt(pooled * (1 - pooled) * (1 + 1 / ratio));
  const b = 0.842 * Math.sqrt(worse * (1 - worse) + BASELINE * (1 - BASELINE) / ratio);
  return Math.ceil(((a + b) / (worse - BASELINE)) ** 2);
};

console.log('bad answers  canary answers needed  all answers at 5%  detected in simulation');
for (const worse of [0.09, 0.10, 0.12, 0.16, 0.24]) {
  const n = needed(worse);
  let found = 0;
  const runs = 1000;
  for (let run = 0; run < runs; run++) if (zScore(draw(n, worse), n, draw(n * 19 > 40_000 ? 40_000 : n * 19, BASELINE), Math.min(n * 19, 40_000)) > Z) found++;
  console.log(`8% -> ${Math.round(worse * 100)}%`.padEnd(13), String(n).padEnd(22), String(n * 20).padEnd(18), `${Math.round(found / runs * 100)}%`);
}

/** Sequential probability ratio test: evidence for "limit" against "baseline" after each answer. */
const LIMIT = 0.12;
const good = Math.log((1 - LIMIT) / (1 - BASELINE));
const badStep = Math.log(LIMIT / BASELINE);
const STOP = Math.log(0.8 / 0.05);
const PASS = Math.log(0.2 / 0.95);

/** Run one canary of up to 3000 answers and report how each method ends. */
const canary = (rate) => {
  let bad = 0; let evidence = 0; let peeked = false; let sequential = null; let stoppedAt = null;
  for (let n = 1; n <= 3000; n++) {
    const isBad = random() < rate;
    if (isBad) bad++;
    evidence += isBad ? badStep : good;
    if (!sequential && evidence >= STOP) { sequential = 'stop'; stoppedAt = n; }
    if (!sequential && evidence <= PASS) { sequential = 'pass'; stoppedAt = n; }
    if (n % 100 === 0 && !peeked) {
      const error = Math.sqrt(BASELINE * (1 - BASELINE) / n);
      if ((bad / n - BASELINE) / error > Z) peeked = true;
    }
  }
  const once = (bad / 3000 - BASELINE) / Math.sqrt(BASELINE * (1 - BASELINE) / 3000) > Z;
  return { once, peeked, sequential, stoppedAt };
};

const percent = (list, test) => `${(list.filter(test).length / list.length * 100).toFixed(1)}%`;
for (const [label, rate] of [['no change (8%)', BASELINE], ['worse (12%)', LIMIT], ['much worse (24%)', 0.24]]) {
  const runs = Array.from({ length: RUNS }, () => canary(rate));
  const median = runs.map((r) => r.stoppedAt ?? 3000).sort((a, b) => a - b)[RUNS / 2];
  console.log(`\n${label}: rolled back by`);
  console.log('  one check after 3000 answers   ', percent(runs, (r) => r.once));
  console.log('  a check after every 100 answers', percent(runs, (r) => r.peeked));
  console.log('  sequential test                ', percent(runs, (r) => r.sequential === 'stop'), `median decision after ${median} answers, undecided ${percent(runs, (r) => !r.sequential)}`);
}
