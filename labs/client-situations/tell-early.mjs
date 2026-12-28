/**
 * When to tell the client that a project is late.
 *
 * Part 1: what telling late costs in options. Part 2: how early a forecast can be trusted.
 * The project has 12 units of work for 12 weeks. All rates are assumptions.
 */
const WEEKS = 12;
const LATE_PACE = 0.75; // units a week of a project that is really behind
const N = 100_000;

console.log(`Without a change, the project ends in week ${WEEKS / LATE_PACE}.`);
console.table([2, 4, 6, 8, 10, 11].map((week) => {
  const remaining = WEEKS - LATE_PACE * week;
  const possible = LATE_PACE * (WEEKS - week);
  return { 'told in week': week, 'work left': remaining, 'possible until the date': possible, 'to cut from the rest %': +(100 * (remaining - possible) / remaining).toFixed(0) };
}));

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

/**
 * Share of projects whose forecast in the given week is at least two weeks late.
 * Weekly progress varies: standard deviation of 35% of the average pace.
 */
function flagged(pace, week, seed) {
  const next = random(seed);
  let count = 0;
  for (let i = 0; i < N; i++) {
    let done = 0;
    for (let w = 0; w < week; w++) {
      const noise = Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next());
      done += Math.max(0, pace * (1 + 0.35 * noise));
    }
    if (WEEKS / (done / week) >= WEEKS + 2) count++;
  }
  return +(100 * count / N).toFixed(0);
}

console.log('Forecast two or more weeks late, share of projects in %:');
console.table([1, 2, 3, 4, 5, 6, 8].map((week) => ({ week, 'really late': flagged(LATE_PACE, week, 1), 'on time': flagged(1, week, 2) })));
