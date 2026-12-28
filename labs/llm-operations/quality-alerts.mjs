/**
 * Four alert rules on a stream of judged answers (pass or fail).
 *
 * For each rule: how often it alarms although nothing changed, and how many days
 * it needs after the pass rate drops from 92% to 85%.
 */
const GOOD = 0.92;
const BAD = 0.85;
const QUIET_DAYS = 90;
const STREAMS = 2_000;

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

/** Alarm when the pass rate of one day is under a fixed limit. */
function dailyLimit(perDay, limit = 0.88) {
  let passed = 0, n = 0;
  return (ok) => {
    passed += ok; n++;
    if (n < perDay) return false;
    const alarm = passed / n < limit;
    passed = n = 0;
    return alarm;
  };
}

/** One-sided z-test on the last `size` answers, repeated after every answer. */
function rollingTest(size = 200, z = 1.645) {
  const window = [];
  let passed = 0;
  const limit = GOOD - z * Math.sqrt(GOOD * (1 - GOOD) / size);
  return (ok) => {
    window.push(ok); passed += ok;
    if (window.length > size) passed -= window.shift();
    return window.length === size && passed / size < limit;
  };
}

/**
 * CUSUM for pass or fail: failures add, passes subtract, the sum never goes below zero.
 * The weights are the log-likelihood ratio between the bad and the good pass rate.
 */
function cusum(h) {
  const onPass = Math.log(BAD / GOOD);
  const onFail = Math.log((1 - BAD) / (1 - GOOD));
  let s = 0;
  return (ok) => { s = Math.max(0, s + (ok ? onPass : onFail)); return s > h; };
}

/** @returns {number} day of the first alarm, or Infinity */
function firstAlarm(rule, next, rate, perDay, maxDays) {
  for (let i = 1; i <= perDay * maxDays; i++) if (rule(next() < rate ? 1 : 0)) return i / perDay;
  return Infinity;
}

/** Share of quiet periods with at least one false alarm. */
function falseAlarms(make, perDay, seed = 1) {
  const next = random(seed);
  let n = 0;
  for (let i = 0; i < STREAMS; i++) if (firstAlarm(make(), next, GOOD, perDay, QUIET_DAYS) < Infinity) n++;
  return n / STREAMS;
}

/** Median and 90th percentile of the days until the alarm, when the drop happens on day 14. */
function delay(make, perDay, seed = 2) {
  const next = random(seed);
  const days = [];
  while (days.length < STREAMS) {
    const rule = make();
    if (firstAlarm(rule, next, GOOD, perDay, 14) < Infinity) continue; // false alarm before the drop, not counted
    days.push(firstAlarm(rule, next, BAD, perDay, 365));
  }
  days.sort((a, b) => a - b);
  return [days[STREAMS / 2], days[STREAMS * 0.9]].map((d) => (d === Infinity ? '> 365' : +d.toFixed(1)));
}

/** Smallest threshold with at most 5% false alarms in a quiet period. */
function calibrate(perDay) {
  let low = 1, high = 15;
  while (high - low > 0.05) {
    const h = (low + high) / 2;
    if (falseAlarms(() => cusum(h), perDay, 3) > 0.05) low = h; else high = h;
  }
  return high;
}

const rows = [];
for (const perDay of [20, 50, 200, 1000]) {
  const h = calibrate(perDay);
  const rules = {
    'daily limit 88%': () => dailyLimit(perDay),
    'last 200, tested each time': () => rollingTest(),
    [`CUSUM h=${h.toFixed(1)}`]: () => cusum(h),
  };
  for (const [name, make] of Object.entries(rules)) {
    const fa = falseAlarms(make, perDay);
    const [p50, p90] = fa > 0.98 ? ['-', '-'] : delay(make, perDay);
    rows.push({ 'judged a day': perDay, rule: name, 'false alarm in 90 days %': +(100 * fa).toFixed(0), 'median days': p50, 'p90 days': p90 });
  }
}
console.table(rows);
