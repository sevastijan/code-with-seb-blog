/**
 * How often does each rule block a harmless change, and how often does it let a
 * bad one in? Uses the measured answers: every case is right as often as it was
 * in ten real runs of the same prompt. Run 02_repeat.py first.
 */
import { readFileSync } from 'node:fs';
import { parse, signTest, worseGroups } from './gate.mjs';

const ROUNDS = 5000;
const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
const cases = read('./data/cases.json');
const runs = Array.from({ length: 10 }, (_, i) => read(`./results/baseline-t07-${i + 1}.json`));

/** A small random generator with a seed, so that every run prints the same table. */
function randomFrom(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}
const random = randomFrom(1);
const share = (list, test) => list.filter(test).length / list.length;
const percent = (value) => `${(value * 100).toFixed(value > 0 && value < 0.01 ? 1 : 0)}%`;

/** For every case: how often was the topic right in ten runs? */
const chances = cases.map((item, i) => share(runs, (run) => parse(run[i].answer)?.topic === item.expected));
const scores = runs.map((run) => share(cases, (item) => parse(run[cases.indexOf(item)].answer)?.topic === item.expected));
console.log('scores of ten runs of the same prompt:', scores.map(percent).join(' '));
console.log('always right:', chances.filter((p) => p === 1).length, 'never right:', chances.filter((p) => p === 0).length,
  'sometimes:', chances.filter((p) => p > 0 && p < 1).length);

/** The rules. Each gets one list of true/false for the old and one for the new version. */
const count = (list) => list.filter(Boolean).length;
const rules = {
  'score must not fall': (before, after) => count(after) < count(before),
  'score may fall by 2 points': (before, after) => count(after) < count(before) - 0.02 * before.length,
  'score may fall by 5 points': (before, after) => count(after) < count(before) - 0.05 * before.length,
  'sign test on changed cases': (before, after) => {
    const broken = count(before.map((ok, i) => ok && !after[i]));
    const repaired = count(before.map((ok, i) => !ok && after[i]));
    return signTest(broken, broken + repaired) < 0.05;
  },
  'sign test, total and per topic': (before, after, picked) => rules['sign test on changed cases'](before, after)
    || worseGroups(picked, picked.filter((_, i) => before[i] && !after[i]), picked.filter((_, i) => !before[i] && after[i])).length > 0,
};

/**
 * Share of rounds in which a rule blocks.
 * @param {Function} rule One of the rules above.
 * @param {number} size Number of cases.
 * @param {(item: object) => number} damage Chance that a case now always fails.
 * @param {number} churn Share of all cases that break and, in the same number,
 *   the share that is repaired, because every edit moves some cases. The three
 *   harmless edits in the lab moved 9 to 11 of 200 cases, so about 2.5% each way.
 */
function blocked(rule, size, damage, churn = 0.025) {
  let blocks = 0;
  for (let round = 0; round < ROUNDS; round++) {
    const picked = Array.from({ length: size }, () => known[Math.floor(random() * known.length)]);
    const before = picked.map((item) => random() < item.chance);
    const after = picked.map((item) => {
      if (random() < damage(item)) return false;
      const good = item.chance >= 0.5;
      const moved = random() < churn / (good ? goodShare : 1 - goodShare);
      return moved ? !good : random() < item.chance;
    });
    if (rule(before, after, picked)) blocks++;
  }
  return percent(blocks / ROUNDS);
}

const goodShare = share(chances, (p) => p >= 0.5);
const known = cases.map((item, i) => ({ ...item, chance: chances[i] }));
for (const size of [50, 200, 500]) {
  console.log(`\n${size} cases`);
  console.table(Object.fromEntries(Object.entries(rules).map(([name, rule]) => [name, {
    'same prompt': blocked(rule, size, () => 0, 0),
    'harmless edit': blocked(rule, size, () => 0),
    '3% damaged': blocked(rule, size, () => 0.03),
    '5% damaged': blocked(rule, size, () => 0.05),
    '10% damaged': blocked(rule, size, () => 0.1),
    'half of one topic': blocked(rule, size, (item) => (item.expected === 'card_delivery' ? 0.5 : 0)),
  }])));
}

console.log('\nOne case that is right with chance p: how often does it pass?');
console.table(Object.fromEntries([1, 0.95, 0.9, 0.8, 0.6, 0.4, 0.2].map((p) => [p, {
  'one try': percent(p),
  'up to 3 tries': percent(1 - (1 - p) ** 3),
  '2 of 3': percent(p ** 3 + 3 * p ** 2 * (1 - p)),
  '3 of 3': percent(p ** 3),
}])));

/** The margin of a score: more cases, or more runs of the same cases? */
const mean = (list) => list.reduce((sum, value) => sum + value, 0) / list.length;
function margin(size, repeats) {
  const results = Array.from({ length: ROUNDS }, () => mean(Array.from({ length: size }, () => {
    const p = chances[Math.floor(random() * chances.length)];
    return mean(Array.from({ length: repeats }, () => (random() < p ? 1 : 0)));
  }))).sort((a, b) => a - b);
  return `±${(((results[Math.floor(ROUNDS * 0.975)] - results[Math.floor(ROUNDS * 0.025)]) / 2) * 100).toFixed(1)}`;
}
console.log('\nMargin of the score in points, for the same number of requests');
console.table([[50, 1], [50, 3], [50, 6], [150, 1], [300, 1]].map(([size, repeats]) => ({ cases: size, runs: repeats, requests: size * repeats, margin: margin(size, repeats) })));
