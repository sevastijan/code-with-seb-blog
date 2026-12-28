/** Tests of everything around the model. No network, no key, no cost. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { ask, buildMessages, FALLBACK, LIMITS, readReply, refund } = await import(process.env.LAB_TARGET ?? './assistant.mjs');

const passages = [{ id: 'returns', text: 'You can return goods within 30 days.' }, { id: 'shipping', text: 'Shipping takes 2 days.' }];
const usage = { input: 100, output: 20 };
/** What a model would send back. */
const says = (data) => ({ content: typeof data === 'string' ? data : JSON.stringify(data), toolCalls: [], finish: 'stop', usage });
const wants = (name, input) => ({ content: '', toolCalls: [{ id: 'call-1', name, input }], finish: 'tool_calls', usage });
const fails = (status) => Object.assign(new Error('failed'), { status });

/** Builds the assistant with a model that plays the given replies, one after another. */
function setup(...replies) {
  const seen = { requests: [], logs: [], refunds: [], sleeps: [] };
  const deps = {
    user: { id: 'u1' },
    search: async () => passages,
    sleep: async (ms) => { seen.sleeps.push(ms); },
    log: (entry) => seen.logs.push(structuredClone(entry)),
    orders: { find: async (id) => (id === 'o1' ? { userId: 'u1', paidCents: 50000, refundedCents: 1000 } : id === 'o2' ? { userId: 'u2', paidCents: 5000, refundedCents: 0 } : null) },
    payments: { refund: async (input) => { seen.refunds.push(input); } },
    callModel: async (request) => {
      seen.requests.push(structuredClone(request));
      const reply = replies.length > 1 ? replies.shift() : replies[0];
      if (reply instanceof Error) throw reply;
      return reply;
    },
  };
  return { deps, seen };
}
const good = says({ answer: '30 days', sources: [1] });

test('returns the answer with the ids of its sources', async () => {
  const { deps, seen } = setup(good);
  assert.deepEqual(await ask('How long?', deps), { answer: '30 days', sources: ['returns'] });
  assert.deepEqual(seen.logs, [{ reason: 'answered', usage, sources: ['returns'] }]);
});

test('numbers the passages and keeps the question', () => {
  const { messages } = buildMessages('How long?', passages);
  assert.match(messages[1].content, /\[1\] You can return[^]*\[2\] Shipping[^]*Question: How long\?$/);
});

test('drops the passages that do not fit, from the end', () => {
  const long = [1, 2, 3].map((n) => ({ id: `p${n}`, text: 'x'.repeat(900) }));
  assert.deepEqual(buildMessages('q', long).kept.map((p) => p.id), ['p1', 'p2']);
});

test('does not ask the model when the search finds nothing', async () => {
  const { deps, seen } = setup(good);
  deps.search = async () => [];
  assert.equal((await ask('?', deps)).answer, FALLBACK);
  assert.equal(seen.requests.length, 0);
});

test('searches with the rights of the user', async () => {
  const { deps } = setup(good);
  let asked;
  deps.search = async (_, user) => { asked = user; return passages; };
  await ask('?', deps);
  assert.equal(asked.id, 'u1');
});

for (const [name, content] of Object.entries({
  'text instead of JSON': 'It is 30 days.',
  'an empty answer': '{"answer": " ", "sources": [1]}',
  'no answer in the passages': '{"answer": null, "sources": []}',
  'no source': '{"answer": "30 days", "sources": []}',
  'a source that does not exist': '{"answer": "30 days", "sources": [3]}',
  'source number zero': '{"answer": "30 days", "sources": [0]}',
})) {
  test(`rejects ${name}`, () => assert.equal(readReply(content, passages), null));
}

test('accepts JSON inside a code block', () => {
  assert.deepEqual(readReply('```json\n{"answer": "a", "sources": [2, 2]}\n```', passages), { answer: 'a', sources: ['shipping'] });
});

test('shows the fallback when the reply cannot be used', async () => {
  assert.equal((await ask('?', setup(says('hello')).deps)).answer, FALLBACK);
});

test('repeats after 429 and 503, with longer pauses', async () => {
  const { deps, seen } = setup(fails(429), fails(503), good);
  assert.equal((await ask('?', deps)).answer, '30 days');
  assert.deepEqual(seen.sleeps, [1000, 2000]);
});

test('gives up after three tries', async () => {
  const { deps, seen } = setup(fails(500));
  assert.equal((await ask('?', deps)).answer, FALLBACK);
  assert.equal(seen.requests.length, LIMITS.tries);
});

test('does not repeat a bad request', async () => {
  const { deps, seen } = setup(fails(400), good);
  assert.equal((await ask('?', deps)).answer, FALLBACK);
  assert.equal(seen.requests.length, 1);
});

test('does not use an answer that was cut off', async () => {
  const { deps } = setup({ ...good, finish: 'length' });
  assert.equal((await ask('?', deps)).answer, FALLBACK);
});

test('runs the tool, sends the result back and adds up the tokens', async () => {
  const { deps, seen } = setup(wants('refund', { orderId: 'o1', cents: 500 }), good);
  await ask('?', deps);
  assert.deepEqual(seen.refunds, [{ orderId: 'o1', cents: 500, key: 'refund-o1-1000' }]);
  assert.deepEqual(seen.requests[1].messages.at(-1), { role: 'tool', id: 'call-1', content: '{"ok":true}' });
  assert.equal(seen.requests[1].messages.at(-2).role, 'assistant');
  assert.deepEqual(seen.logs[0].usage, { input: 200, output: 40 });
});

for (const [name, input, error] of [
  ['the order of another customer', { orderId: 'o2', cents: 100 }, 'order not found'],
  ['more than was paid and not yet returned', { orderId: 'o1', cents: 49500 }, 'more than was paid'],
  ['more than the limit', { orderId: 'o1', cents: 20001 }, 'needs a person'],
  ['a negative amount', { orderId: 'o1', cents: -5 }, 'invalid input'],
  ['an amount as text', { orderId: 'o1', cents: '500' }, 'invalid input'],
]) {
  test(`refuses to refund ${name}`, async () => {
    const { deps, seen } = setup(good);
    assert.deepEqual(await refund(input, deps), { error });
    assert.equal(seen.refunds.length, 0);
  });
}

test('tells the model about an unknown tool and goes on', async () => {
  const { deps, seen } = setup(wants('delete_all', {}), good);
  assert.equal((await ask('?', deps)).answer, '30 days');
  assert.match(seen.requests[1].messages.at(-1).content, /unknown tool/);
});

test('stops when the model calls tools forever', async () => {
  const { deps, seen } = setup(wants('delete_all', {}));
  assert.equal((await ask('?', deps)).answer, FALLBACK);
  assert.equal(seen.requests.length, LIMITS.steps);
});
