/** Run with: node --test */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { judge, signTest } from './gate.mjs';

const cases = Array.from({ length: 40 }, (_, i) => ({ id: `c${i}`, expected: i < 20 ? 'cards' : 'transfers', critical: i === 0 }));
const answer = (topic) => JSON.stringify({ topic, urgent: false });
/** Correct answers for every case, except for the given ids. */
const answers = (...wrong) => new Map(cases.map((item) => [
  item.id, answer(wrong.includes(item.id) ? (item.expected === 'cards' ? 'transfers' : 'cards') : item.expected),
]));

test('the same answers pass', () => {
  assert.equal(judge(cases, answers('c5'), answers('c5')).status, 'pass');
});

test('one broken case is not enough to block', () => {
  assert.equal(judge(cases, answers(), answers('c5')).status, 'pass');
});

test('a critical case blocks alone', () => {
  assert.match(judge(cases, answers(), answers('c0')).reason, /critical/);
});

test('one group can block when the total looks fine', () => {
  const before = answers('c20', 'c21', 'c22', 'c23', 'c24', 'c25');
  const after = answers('c5', 'c6', 'c7', 'c8', 'c9', 'c10', 'c11');
  assert.equal(judge(cases, before, after).reason, 'worse for: cards');
});

test('a topic that does not exist is not a valid answer', () => {
  const after = new Map([...answers()].map(([id]) => [id, answer('Card Lost')]));
  assert.match(judge(cases, answers(), after).reason, /not valid/);
});

test('a missing answer is an error of the check, not a bad prompt', () => {
  const after = answers();
  after.delete('c3');
  assert.equal(judge(cases, answers(), after).status, 'error');
});

test('sign test: 5 broken and 0 repaired is rare, 5 and 5 is not', () => {
  assert.equal(signTest(5, 5), 1 / 32);
  assert.ok(signTest(5, 10) > 0.6);
});
