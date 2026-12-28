/**
 * Three ways to pick 50 cases from production, and what each one tells you.
 * The traffic is invented: eight topics, with a known share and a known success rate.
 */
import { mean, quantile, random } from './random.mjs'

const RUNS = 20_000
const SIZE = 50

/** share of traffic and real success rate per topic */
const topics = [
  { name: 'order status', share: 0.38, rate: 0.96 },
  { name: 'delivery', share: 0.24, rate: 0.93 },
  { name: 'returns', share: 0.14, rate: 0.88 },
  { name: 'invoice', share: 0.1, rate: 0.9 },
  { name: 'product question', share: 0.07, rate: 0.8 },
  { name: 'warranty', share: 0.04, rate: 0.7 },
  { name: 'payment dispute', share: 0.02, rate: 0.55 },
  { name: 'account deletion', share: 0.01, rate: 0.6 },
]
const truth = topics.reduce((sum, { share, rate }) => sum + share * rate, 0)
const next = random(7)

/** @param {(t: typeof topics[number]) => number} weight @returns {number} index of a topic drawn by weight */
function draw(weight) {
  const total = topics.reduce((sum, topic) => sum + weight(topic), 0)
  let left = next() * total
  return topics.findIndex((topic) => (left -= weight(topic)) < 0)
}

/** 50 random requests, average of the results. */
function randomSample() {
  const counts = topics.map(() => 0)
  let passed = 0
  for (let i = 0; i < SIZE; i += 1) {
    const topic = draw(({ share }) => share)
    counts[topic] += 1
    if (next() < topics[topic].rate) passed += 1
  }
  return { estimate: passed / SIZE, counts }
}

/** The same number for every topic; the average is weighted by the share of traffic, or not. */
function stratifiedSample(weighted) {
  const counts = topics.map((_, i) => Math.floor(SIZE / topics.length) + (i < SIZE % topics.length ? 1 : 0))
  const rates = topics.map(({ rate }, i) => {
    let passed = 0
    for (let k = 0; k < counts[i]; k += 1) if (next() < rate) passed += 1
    return passed / counts[i]
  })
  const estimate = weighted
    ? rates.reduce((sum, rate, i) => sum + rate * topics[i].share, 0)
    : rates.reduce((sum, rate, i) => sum + rate * counts[i], 0) / SIZE
  return { estimate, counts }
}

const percent = (value) => `${(100 * value).toFixed(1)}%`
console.log('real success rate', percent(truth))
const methods = {
  'random requests': randomSample,
  'same number per topic, plain average': () => stratifiedSample(false),
  'same number per topic, weighted average': () => stratifiedSample(true),
}
for (const [name, method] of Object.entries(methods)) {
  const runs = Array.from({ length: RUNS }, method)
  const estimates = runs.map(({ estimate }) => estimate)
  const rare = runs.map(({ counts }) => counts[6] + counts[7])
  console.log(name, '| average result', percent(mean(estimates)), '| 90% of results', percent(quantile(estimates, 0.05)), 'to', percent(quantile(estimates, 0.95)),
    '| no case for at least one topic', percent(mean(runs.map(({ counts }) => (counts.includes(0) ? 1 : 0)))),
    '| cases for the two rare topics', mean(rare).toFixed(1))
}

/** Only failures, as reported: what the topics of a complaint set look like. */
const failing = topics.map(({ share, rate }) => share * (1 - rate))
const allFailing = failing.reduce((sum, value) => sum + value, 0)
console.log('topics in a set made only of failures:', topics.map(({ name }, i) => `${name} ${percent(failing[i] / allFailing)}`).join(', '))

/** A change breaks one rare topic: success falls from 60% to 10%. How often is it seen? */
for (const perTopic of [0, 1, 3, 6, 10]) {
  let seen = 0
  for (let run = 0; run < RUNS; run += 1) {
    let broken = 0
    let repaired = 0
    for (let k = 0; k < perTopic; k += 1) {
      const before = next() < 0.6
      // The same case: a case that failed stays failed, a case that passed survives with 1/6.
      const after = before && next() < 1 / 6
      if (before && !after) broken += 1
      if (!before && after) repaired += 1
    }
    if (broken - repaired >= 2) seen += 1
  }
  console.log(`rare topic broken, ${perTopic} cases: at least two broken cases in`, percent(seen / RUNS))
}
