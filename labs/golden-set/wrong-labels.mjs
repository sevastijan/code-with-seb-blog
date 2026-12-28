/**
 * What wrong expected answers do to a score and to a comparison of two versions.
 * A case with a wrong expected answer marks a good result as failed. A bad result
 * passes there only if it repeats the mistake of the label, assumed for one in five.
 */
import { mean, random } from './random.mjs'

const RUNS = 20_000
const next = random(11)
const REPEATS_MISTAKE = 0.2

/** @param {boolean} good @param {boolean} wrongLabel @returns {boolean} whether the check passes */
const passes = (good, wrongLabel) => (wrongLabel ? !good && next() < REPEATS_MISTAKE : good)

const percent = (value) => `${(100 * value).toFixed(0)}%`
for (const size of [50, 200]) {
  for (const share of [0, 0.05, 0.1, 0.2]) {
    const scores = []
    let wins = 0
    let ties = 0
    for (let run = 0; run < RUNS; run += 1) {
      let a = 0
      let b = 0
      for (let i = 0; i < size; i += 1) {
        const wrong = next() < share
        const difficulty = next() // shared by both versions: B solves everything A solves, and more
        if (passes(difficulty < 0.85, wrong)) a += 1
        if (passes(difficulty < 0.93, wrong)) b += 1
      }
      scores.push(b / size)
      if (b > a) wins += 1
      if (b === a) ties += 1
    }
    console.log(`${size} cases, ${percent(share)} wrong labels: a version that is right in 93% scores`, percent(mean(scores)), '| the better version wins', percent(wins / RUNS), '| draw', percent(ties / RUNS))
  }
}

/**
 * Expected answers copied from version A. The reviewer overlooks a share of A's mistakes,
 * so A's wrong answer becomes the expected one and the better version B is marked as wrong.
 */
for (const overlooked of [0, 0.25, 0.5, 0.75]) {
  const size = 50
  const scores = { a: [], b: [] }
  let worseWins = 0
  for (let run = 0; run < RUNS; run += 1) {
    let a = 0
    let b = 0
    for (let i = 0; i < size; i += 1) {
      const difficulty = next()
      const aGood = difficulty < 0.85
      const bGood = difficulty < 0.93
      const copiedMistake = !aGood && next() < overlooked
      if (copiedMistake || aGood) a += 1
      if (copiedMistake ? !bGood && next() < REPEATS_MISTAKE : bGood) b += 1
    }
    scores.a.push(a / size)
    scores.b.push(b / size)
    if (a > b) worseWins += 1
  }
  console.log(`answers copied from A, ${percent(overlooked)} of its mistakes overlooked: A scores`, percent(mean(scores.a)), '| B scores', percent(mean(scores.b)), '| the worse version wins', percent(worseWins / RUNS))
}
