/**
 * Decides whether a new prompt may go in. Compares its answers with the answers
 * of the version in production, case by case.
 *
 * Usage: node gate.mjs <baseline.json> <candidate.json>
 * Exit code 0: pass. 1: worse. 2: the check itself did not work.
 */
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** How many of the cases may give an answer that the code cannot read. */
const MAX_INVALID_SHARE = 0.01;
/** The chance of a false alarm that we accept. */
const ALPHA = 0.05;

/**
 * Reads one answer and says whether the code could use it.
 * @param {string} text The answer of the model.
 * @param {Set<string>} [topics] The allowed topics.
 * @returns {{ topic: string, urgent: boolean } | null}
 */
export function parse(text, topics) {
  try {
    const data = JSON.parse(text);
    const valid = typeof data?.topic === 'string' && typeof data?.urgent === 'boolean' && (!topics || topics.has(data.topic));
    return valid ? data : null;
  } catch {
    return null;
  }
}

/**
 * The chance to see at least `broken` broken cases among `changed` changed ones,
 * if a change breaks and repairs cases equally often (one-sided sign test).
 * @param {number} broken Cases that were right and are wrong now.
 * @param {number} changed Broken plus repaired cases.
 */
export function signTest(broken, changed) {
  let term = 0.5 ** changed;
  let sum = 0;
  for (let k = 0; k <= changed; k++) {
    if (k >= broken) sum += term;
    term = (term * (changed - k)) / (k + 1);
  }
  return Math.min(1, sum);
}

/**
 * Finds groups of cases that got worse, even when the total looks fine.
 * Every group is one more chance for a false alarm, so the limit is divided.
 * @param {{ id: string, expected: string }[]} cases
 * @param {{ id: string, expected: string }[]} broken
 * @param {{ id: string, expected: string }[]} repaired
 * @returns {string[]} The names of the groups.
 */
export function worseGroups(cases, broken, repaired) {
  const groups = [...new Set(cases.map((item) => item.expected))];
  return groups.filter((group) => {
    const lost = broken.filter((item) => item.expected === group).length;
    const won = repaired.filter((item) => item.expected === group).length;
    return signTest(lost, lost + won) < ALPHA / groups.length;
  });
}

/**
 * Applies the rules, from the cheapest to the most careful one.
 * @param {{ id: string, expected: string, critical?: boolean }[]} cases
 * @param {Map<string, string>} before Answers of the version in production.
 * @param {Map<string, string>} after Answers of the new version.
 */
export function judge(cases, before, after) {
  const right = (answers, item) => parse(answers.get(item.id))?.topic === item.expected;
  const topics = new Set(cases.map((item) => item.expected));
  const missing = cases.filter((item) => !before.has(item.id) || !after.has(item.id));
  if (missing.length > 0) return { status: 'error', reason: `${missing.length} cases have no answer` };

  const invalid = cases.filter((item) => parse(after.get(item.id), topics) === null);
  const broken = cases.filter((item) => right(before, item) && !right(after, item));
  const repaired = cases.filter((item) => !right(before, item) && right(after, item));
  const chance = signTest(broken.length, broken.length + repaired.length);
  const facts = {
    correctBefore: cases.filter((item) => right(before, item)).length,
    correctAfter: cases.filter((item) => right(after, item)).length,
    invalid: invalid.length,
    broken: broken.map((item) => item.id),
    repaired: repaired.map((item) => item.id),
    chance,
  };

  const critical = broken.filter((item) => item.critical);
  if (invalid.length > cases.length * MAX_INVALID_SHARE) return { status: 'fail', reason: `${invalid.length} answers are not valid`, ...facts };
  if (critical.length > 0) return { status: 'fail', reason: `critical cases broke: ${critical.map((item) => item.id).join(', ')}`, ...facts };
  if (chance < ALPHA) return { status: 'fail', reason: `${broken.length} cases broke and ${repaired.length} were repaired`, ...facts };
  const groups = worseGroups(cases, broken, repaired);
  if (groups.length > 0) return { status: 'fail', reason: `worse for: ${groups.join(', ')}`, ...facts };
  return { status: 'pass', reason: `${broken.length} cases broke and ${repaired.length} were repaired`, ...facts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const read = (path) => JSON.parse(readFileSync(path, 'utf8'));
  const answers = (path) => new Map(read(path).map((row) => [row.id, row.answer]));
  let result;
  try {
    result = judge(read(new URL('./data/cases.json', import.meta.url)), answers(process.argv[2]), answers(process.argv[3]));
  } catch (error) {
    result = { status: 'error', reason: error.message };
  }
  const { broken = [], repaired = [], ...summary } = result;
  console.log(JSON.stringify(summary));
  if (broken.length > 0) console.log(`Read these first: ${broken.slice(0, 10).join(', ')}`);
  process.exitCode = { pass: 0, fail: 1, error: 2 }[result.status];
}
