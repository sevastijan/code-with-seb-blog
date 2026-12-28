/** The prompt and the parser must speak about the same fields. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { buildMessages, readReply } = await import(process.env.LAB_TARGET ?? './assistant.mjs');

test('the example in the prompt is a reply that the parser accepts', () => {
  const rules = buildMessages('q', [{ id: 'p', text: 'text' }]).messages[0].content;
  const example = rules.match(/Reply with JSON: (\{.*\})/)[1].replace('string or null', '"text"').replace('[numbers of passages]', '[1]');
  assert.ok(readReply(example, [{ id: 'p' }]));
});
