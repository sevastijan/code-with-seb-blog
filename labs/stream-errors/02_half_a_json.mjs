/**
 * Cuts one JSON answer after every character and repairs it, as live interfaces do.
 * How often does the result look valid and carry a wrong value?
 * Usage: node 02_half_a_json.mjs
 */
import { parsePartialJson } from 'ai';

const ANSWER = { action: 'refund', amount_cents: 12500, order: 'A-70112', approved: false, reason: 'Broken zip, customer sent a photo' };
const text = JSON.stringify(ANSWER);

/** Checks presence and type of the required fields, as a schema would. */
const looksValid = (value) =>
  typeof value?.action === 'string' && Number.isInteger(value.amount_cents) && typeof value.order === 'string' && typeof value.approved === 'boolean' && typeof value.reason === 'string';

const counts = { 'JSON.parse accepts it': 0, 'repaired into an object': 0, 'has a wrong amount': 0, 'has a wrong order number': 0, 'passes the schema with a cut text': 0 };
const amounts = new Set();
for (let length = 1; length < text.length; length += 1) {
  const part = text.slice(0, length);
  try {
    JSON.parse(part);
    counts['JSON.parse accepts it'] += 1;
  } catch { /* expected for every cut */ }
  const { value } = await parsePartialJson(part);
  if (!value || typeof value !== 'object') continue;
  counts['repaired into an object'] += 1;
  if ('amount_cents' in value && value.amount_cents !== ANSWER.amount_cents) {
    counts['has a wrong amount'] += 1;
    amounts.add(value.amount_cents);
  }
  if (value.order && value.order !== ANSWER.order) counts['has a wrong order number'] += 1;
  if (looksValid(value) && value.reason !== ANSWER.reason) counts['passes the schema with a cut text'] += 1;
}
console.log(`${text.length - 1} places to cut\n${text}`);
for (const [name, count] of Object.entries(counts)) console.log(`${name.padEnd(36)} ${count}`);
console.log('amounts on the way:', [...amounts].join(', '));
