/**
 * Compares two runs of a changing golden dataset only on the cases that did not change.
 * The results are invented: the application got better, and the new cases are harder.
 */

/** @typedef {{id: string, hash: string, passed: boolean}} Result hash = checksum of input and expected answer */

/**
 * @param {Result[]} before @param {Result[]} after
 * @returns {{before: number, after: number, common: number, added: number, changed: number, removed: number}}
 */
export function compare(before, after) {
  const old = new Map(before.map((result) => [result.id, result]))
  const now = new Map(after.map((result) => [result.id, result]))
  const common = after.filter(({ id, hash }) => old.get(id)?.hash === hash)
  const rate = (list) => list.filter(({ passed }) => passed).length / list.length
  return {
    before: rate(common.map(({ id }) => old.get(id))),
    after: rate(common),
    common: common.length,
    added: after.filter(({ id }) => !old.has(id)).length,
    changed: after.filter(({ id, hash }) => old.has(id) && old.get(id).hash !== hash).length,
    removed: before.filter(({ id }) => !now.has(id)).length,
  }
}

const make = (from, count, failed, hash = 'v1') =>
  Array.from({ length: count }, (_, i) => ({ id: `case-${from + i}`, hash, passed: i >= failed }))

const march = make(1, 50, 9)
// The same 40 cases with 4 failures, 5 expected answers corrected, 20 harder cases added, 5 retired.
const june = [...make(1, 40, 4), ...make(41, 5, 3, 'v2'), ...make(101, 20, 11)]
const total = (list) => `${Math.round((100 * list.filter(({ passed }) => passed).length) / list.length)}%`
console.log('whole set: March', total(march), '| June', total(june))
console.log(compare(march, june))
