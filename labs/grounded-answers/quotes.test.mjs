import assert from 'node:assert/strict';
import test from 'node:test';
import { checkQuote } from './quotes.mjs';

const passages = ['Refunds take 14 days. Cards are refunded first.', 'You can’t return opened software within 30 days.'];
const check = (source, text) => checkQuote({ source, text }, passages);

test('accepts a copied sentence', () => assert.deepEqual(check(1, 'Refunds take 14 days.'), { status: 'exact', source: 1 }));
test('ignores spaces, capitals and the kind of quotation mark', () => assert.equal(check(2, "you can't  return opened software").status, 'exact'));
test('corrects the number', () => assert.deepEqual(check(1, 'return opened software within 30 days'), { status: 'wrong number', source: 2 }));
test('refuses a changed number', () => assert.equal(check(1, 'Refunds take 10 days.').status, 'not found'));
test('refuses half a number', () => assert.equal(check(2, 'opened software within 3').status, 'not found'));
test('refuses a passage that does not exist', () => assert.equal(check(7, 'Refunds take 12 working days').status, 'not found'));
test('refuses quotes that are too short to prove anything', () => assert.equal(check(1, '14 days').status, 'not found'));
