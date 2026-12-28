/** The same expressions as gotchas.py, in JavaScript. */

/** Collect items; the default array is created on every call. */
const add = (item, items = []) => { items.push(item); return items; };

/** Print the result of an action, or the error it threw. */
const attempt = (label, action) => {
  try { console.log(label.padEnd(32), action()); }
  catch (error) { console.log(label.padEnd(32), `${error.name}: ${error.message}`); }
};

add('a');
attempt('shared default argument', () => add('b'));
attempt('Boolean([]), Boolean({})', () => [Boolean([]), Boolean({})]);
attempt("'5' * 2", () => '5' * 2);
attempt("'5' + 2", () => '5' + 2);
attempt('missing key', () => ({ id: 1 }).name);
attempt('Math.floor(-7 / 2), -7 % 3', () => [Math.floor(-7 / 2), -7 % 3]);
attempt('Math.round(2.5), (3.5)', () => [Math.round(2.5), Math.round(3.5)]);
attempt('2 ** 53 + 1', () => 2 ** 53 + 1);
attempt('[1, 2] == [1, 2]', () => [1, 2] == [1, 2]);
attempt('[10, 9, 1].sort()', () => [10, 9, 1].sort());
attempt('closures in a loop', () => { const f = []; for (let i = 0; i < 3; i++) f.push(() => i); return f.map((g) => g()); });
attempt('length of an emoji family', () => '\u{1F468}\u200d\u{1F469}'.length);
