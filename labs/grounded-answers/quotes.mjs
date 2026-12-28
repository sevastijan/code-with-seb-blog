/**
 * Checks quotes against the passages that the model has received.
 */

/** Keeps letters and digits, so that spaces and quotation marks make no difference. */
const plain = (text) => text.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

/**
 * Finds the passage that a quote was copied from.
 * @param {{ source: number, text: string }} quote source counts from 1, as in the prompt
 * @param {string[]} passages
 * @returns {{ status: 'exact' | 'wrong number' | 'not found', source: number | null }}
 */
export function checkQuote(quote, passages) {
  const wanted = ` ${plain(quote.text)} `;
  if (wanted.trim().split(' ').length < 4) return { status: 'not found', source: null };
  const has = (passage) => ` ${plain(passage ?? '')} `.includes(wanted);
  if (has(passages[quote.source - 1])) return { status: 'exact', source: quote.source };
  const other = passages.findIndex(has);
  return other === -1 ? { status: 'not found', source: null } : { status: 'wrong number', source: other + 1 };
}
