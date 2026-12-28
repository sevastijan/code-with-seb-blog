/**
 * How far a score drifts from the truth when the same cases choose the prompt.
 * Every prompt here has the same real success rate, so each gain is luck.
 */
import { mean, quantile, random } from './random.mjs'

const RUNS = 5_000
const next = random(3)
const percent = (value) => `${(100 * value).toFixed(1)}%`

/**
 * Results of `count` prompts on the same cases. Cases differ in difficulty, prompts do not differ in quality.
 * @returns {number} the best score among them
 */
function bestOf(count, cases) {
  const difficulty = Array.from({ length: cases }, () => (next() < 0.6 ? 0.98 : 0.55))
  let best = 0
  for (let prompt = 0; prompt < count; prompt += 1) {
    let passed = 0
    for (const rate of difficulty) if (next() < rate) passed += 1
    best = Math.max(best, passed / cases)
  }
  return best
}

const truth = 0.6 * 0.98 + 0.4 * 0.55
console.log('real success rate of every prompt', percent(truth))
for (const cases of [50, 200]) {
  for (const count of [1, 5, 20, 50]) {
    const best = Array.from({ length: RUNS }, () => bestOf(count, cases))
    console.log(`${cases} cases, best of ${count} prompts:`, percent(mean(best)), '| 90% of results', percent(quantile(best, 0.05)), 'to', percent(quantile(best, 0.95)))
  }
}
