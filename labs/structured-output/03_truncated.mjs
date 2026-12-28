/**
 * The npm package jsonrepair on the same cut answers as 03_truncated.py. Runs offline.
 * Usage: npm install jsonrepair && node 03_truncated.mjs
 */
import { jsonrepair } from 'jsonrepair';

const items = [
  { name: 'desk lamp', qty: 12 },
  { name: 'whiteboard', qty: 3 },
  { name: 'cable box', qty: 24 },
  { name: 'notebook', qty: 150 },
];
const rest = { customer: 'Ola Nowak', express: true, total: 1249.5, note: 'Leave it with the neighbour, not at the door' };
const layouts = {
  'list is the last field': { ...rest, items },
  'list first, total last': { items, customer: rest.customer, express: true, note: rest.note, total: rest.total },
  'list, then item_count last': { ...rest, items, item_count: 4 },
};

/** The checks a typical validator makes: all fields present, right types, no extra rules. */
const fits = (data, keys) =>
  keys.every((key) => key in data) &&
  typeof data.express === 'boolean' &&
  typeof data.total === 'number' &&
  typeof data.note === 'string' &&
  (!keys.includes('item_count') || typeof data.item_count === 'number') &&
  Array.isArray(data.items) &&
  data.items.length > 0 &&
  data.items.every((item) => typeof item.name === 'string' && typeof item.qty === 'number');

for (const [name, value] of Object.entries(layouts)) {
  const text = JSON.stringify(value);
  let repaired = 0;
  let wrong = 0;
  for (let cut = 1; cut < text.length; cut += 1) {
    try {
      const data = JSON.parse(jsonrepair(text.slice(0, cut)));
      repaired += 1;
      if (data && typeof data === 'object' && fits(data, Object.keys(value)) && JSON.stringify(data) !== text) wrong += 1;
    } catch {
      // Not repairable, which is the honest outcome.
    }
  }
  console.log(`${name}: ${text.length - 1} cuts, repaired ${repaired}, fits the schema and is wrong ${wrong}`);
}

const cases = {
  'code fence': '```json\n{"qty": 3}\n```',
  'trailing comma': '{"qty": 3,}',
  'single quotes': "{'qty': 3}",
  comment: '{"qty": 3 // three\n}',
  'Python literals': '{"ok": True, "x": None}',
  'text around it': 'Sure! {"qty": 3} Let me know.',
  'inner quotes': '{"size": "a 24" monitor"}',
  'comma as decimal': '{"total": 1249,50}',
  'two objects': '{"qty": 3}\n{"qty": 5}',
  'missing value': '{"qty": , "name": "lamp"}',
  'no JSON at all': 'I cannot help with that.',
};
for (const [name, text] of Object.entries(cases)) {
  let result;
  try {
    result = JSON.stringify(JSON.parse(jsonrepair(text)));
  } catch (error) {
    result = `error: ${error.message}`;
  }
  console.log(`  ${name.padEnd(18)}${result}`);
}
