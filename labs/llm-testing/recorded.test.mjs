/** The same client with replies that a real API sent on 28 December 2026. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { recorded, replay } from './recording.mjs';

const { readResponse, readStream } = await import(process.env.LAB_CLIENT ?? './client.mjs');
const load = (name) => JSON.parse(readFileSync(new URL(`./recordings/${name}.json`, import.meta.url), 'utf8'));
const LINE = 'Zażółć gęślą jaźń. 你好。';

test('text', async () => assert.match((await readResponse(replay(load('text')))).content, /parcel/i));
test('tool call, where the text is null', async () => {
  const reply = await readResponse(replay(load('tool')));
  assert.equal(reply.toolCalls[0].input.orderId, 'o1');
  assert.equal(reply.content, '');
});
test('cut answer', async () => assert.equal((await readResponse(replay(load('cut')))).finish, 'length'));
test('cut while the model was still thinking, where the text is null', async () => {
  const reply = await readResponse(replay(load('cut-while-thinking')));
  assert.deepEqual([reply.finish, reply.content], ['length', '']);
});
test('too many requests', () => assert.rejects(readResponse(replay(load('busy'))), { status: 429 }));
test('unknown model', () => assert.rejects(readResponse(replay(load('bad-model'))), { status: 400 }));
for (const [label, size] of [['in one piece', Infinity], ['in pieces of 1,000 bytes', 1000], ['byte by byte', 1]]) {
  test(`streamed text ${label}`, async () => {
    const reply = await readStream(replay(load('stream'), size));
    assert.deepEqual([reply.content.trim(), reply.finish], [LINE, 'stop']);
    assert.ok(reply.usage.output > 0);
  });
  test(`streamed tool call ${label}`, async () => {
    const reply = await readStream(replay(load('stream-tool'), size));
    assert.equal(reply.toolCalls.length, 1);
    assert.equal(reply.toolCalls[0].input.orderId, 'o1');
  });
}
test('a stream that breaks off is an error', () => {
  const entry = load('stream');
  return assert.rejects(readStream(replay({ ...entry, body: entry.body.slice(0, entry.body.length / 2) })));
});

if (!process.env.LAB_CLIENT) {
  test('a changed request does not get an old recording', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'recordings-'));
    let calls = 0;
    const api = async () => { calls++; return new Response('{"user_id":"org_0123456789abcdef"}', { headers: { 'content-type': 'application/json' } }); };
    const ask = (record, prompt) => recorded(dir, api, record)('https://api.example/chat', { body: JSON.stringify({ prompt }) });
    await ask(true, 'one');
    assert.deepEqual(await (await ask(false, 'one')).json(), { user_id: 'removed' });
    assert.equal(calls, 1);
    await assert.rejects(ask(false, 'two'), /No recording/);
  });
}
