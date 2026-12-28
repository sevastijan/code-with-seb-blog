/**
 * Checks a golden dataset before it is used: node lint.mjs cases.jsonl [prompt.txt]
 * Finds missing fields, repeated ids, near duplicates, thin topics and cases that leaked into the prompt.
 */
import { readFileSync } from 'node:fs'

const REQUIRED = ['id', 'topic', 'source', 'added', 'input', 'expected']
const MIN_PER_TOPIC = 5
const SIMILAR = 0.5

/** @param {string} text @returns {Set<string>} groups of three characters, without case and punctuation */
export function trigrams(text) {
  const clean = ` ${text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  return new Set(Array.from({ length: Math.max(0, clean.length - 2) }, (_, i) => clean.slice(i, i + 3)))
}

/** @param {Set<string>} a @param {Set<string>} b @returns {number} shared groups divided by all groups */
const similarity = (a, b) => {
  const shared = [...a].filter((item) => b.has(item)).length
  return shared / (a.size + b.size - shared)
}

/** @param {Set<string>} part @param {Set<string>} whole @returns {number} share of `part` found in `whole` */
const contained = (part, whole) => [...part].filter((item) => whole.has(item)).length / part.size

/**
 * @param {object[]} cases parsed lines of the file
 * @param {string} [prompt] text of the prompt under test
 * @returns {string[]} problems, empty when the set is clean
 */
export function lint(cases, prompt = '') {
  const problems = []
  const ids = new Set()
  const topics = new Map()
  const grams = cases.map(({ input }) => trigrams(input ?? ''))
  const lines = prompt.split('\n').filter((line) => line.trim()).map(trigrams)
  cases.forEach((item, i) => {
    const missing = REQUIRED.filter((field) => item[field] === undefined)
    if (missing.length) problems.push(`${item.id}: missing ${missing.join(', ')}`)
    if (ids.has(item.id)) problems.push(`${item.id}: id used twice`)
    ids.add(item.id)
    topics.set(item.topic, (topics.get(item.topic) ?? 0) + 1)
    for (let j = 0; j < i; j += 1) {
      const score = similarity(grams[i], grams[j])
      if (score >= SIMILAR) problems.push(`${item.id}: almost the same as ${cases[j].id} (${score.toFixed(2)})`)
    }
    if (lines.some((line) => contained(grams[i], line) > 0.9)) problems.push(`${item.id}: its text is in the prompt`)
  })
  for (const [topic, count] of topics) if (count < MIN_PER_TOPIC) problems.push(`topic "${topic}": ${count} cases, fewer than ${MIN_PER_TOPIC}`)
  return problems
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [file, promptFile] = process.argv.slice(2)
  const cases = readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line))
  const problems = lint(cases, promptFile ? readFileSync(promptFile, 'utf8') : '')
  console.log(problems.join('\n') || `${cases.length} cases, no problems`)
  process.exitCode = problems.length ? 1 : 0
}
