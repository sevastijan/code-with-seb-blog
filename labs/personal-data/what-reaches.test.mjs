import assert from 'node:assert/strict';
import test from 'node:test';
import { count, run, VERSIONS } from './what-reaches.mjs';

/** The list of personal data this feature may send. Anything else fails the build. */
const ALLOWED = ['health detail in a message'];

test('only allowed personal data reaches the model', async () => {
  const sent = Object.entries(count(await run(VERSIONS.trimmed))).filter(([, { requests }]) => requests > 0);
  assert.deepEqual(sent.map(([name]) => name), ALLOWED);
});
test('the same check catches the first version', async () => {
  const sent = Object.entries(count(await run(VERSIONS['first version']))).filter(([, { requests }]) => requests > 0);
  assert.equal(sent.length, 10);
});
