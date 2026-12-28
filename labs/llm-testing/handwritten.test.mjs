/** Tests of the client with replies that a person wrote from memory and the documentation. */
import assert from 'node:assert/strict';
import { test } from 'node:test';

const { readResponse, readStream } = await import(process.env.LAB_CLIENT ?? './client.mjs');
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const usage = { prompt_tokens: 10, completion_tokens: 5 };
const call = { id: 'c1', type: 'function', function: { name: 'get_order', arguments: '{"orderId":"o1"}' } };
/** Sends every event in its own piece, as one would imagine it. */
const stream = (...events) => new Response(new ReadableStream({
  start(controller) {
    for (const event of [...events.map((e) => JSON.stringify(e)), '[DONE]']) controller.enqueue(new TextEncoder().encode(`data: ${event}\n\n`));
    controller.close();
  },
}));

test('reads a text', async () => {
  const reply = await readResponse(json({ choices: [{ message: { content: 'Hello' }, finish_reason: 'stop' }], usage }));
  assert.deepEqual(reply, { content: 'Hello', toolCalls: [], finish: 'stop', usage: { input: 10, output: 5 } });
});
test('reads a tool call', async () => {
  const reply = await readResponse(json({ choices: [{ message: { content: '', tool_calls: [call] }, finish_reason: 'tool_calls' }], usage }));
  assert.deepEqual(reply.toolCalls, [{ id: 'c1', name: 'get_order', input: { orderId: 'o1' } }]);
});
test('reports a cut answer', async () => {
  assert.equal((await readResponse(json({ choices: [{ message: { content: 'Hel' }, finish_reason: 'length' }], usage }))).finish, 'length');
});
test('keeps the status of an error', async () => {
  await assert.rejects(readResponse(json({ error: { message: 'slow down' } }, 429)), { status: 429 });
});
test('joins a streamed text', async () => {
  const pieces = [];
  const reply = await readStream(stream(
    { choices: [{ delta: { content: 'Hel' }, finish_reason: null }] },
    { choices: [{ delta: { content: 'lo' }, finish_reason: 'stop' }], usage },
  ), (text) => pieces.push(text));
  assert.equal(reply.content, 'Hello');
  assert.deepEqual(pieces, ['Hel', 'lo']);
  assert.equal(reply.finish, 'stop');
});
test('reads a streamed tool call', async () => {
  const reply = await readStream(stream({ choices: [{ delta: { tool_calls: [{ index: 0, ...call }] }, finish_reason: 'tool_calls' }], usage }));
  assert.deepEqual(reply.toolCalls, [{ id: 'c1', name: 'get_order', input: { orderId: 'o1' } }]);
});
