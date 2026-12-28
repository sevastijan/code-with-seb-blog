import assert from 'node:assert/strict';
import { test } from 'node:test';
import { nothingNew, onlyErrors, sameCall, sameCallAndResult } from './detect.mjs';
import { createGuard, withTimeout } from './limits.mjs';
import { runAgent } from './loop.mjs';
import { say, scripted, use } from './scripted.mjs';

const input_schema = { type: 'object', properties: {} };
const fail = () => {
  throw new Error('boom');
};
const tools = {
  ok: { description: 'Works', input_schema, run: () => 'fine' },
  broken: { description: 'Fails', input_schema, run: fail },
};
const start = async (script, extra = {}) => {
  const { model, requests } = scripted(script);
  return { ...(await runAgent({ system: 's', prompt: 'p', tools, model, ...extra })), requests };
};
const step = (name, input, result, error = false) => ({ name, input, result, error });

test('all results of one round go back in one message', async () => {
  const { requests } = await start((n) => (n === 1 ? use(['ok', {}], ['broken', {}]) : say('end')));
  assert.equal(requests[1].messages.length, 3);
  assert.deepEqual(requests[1].messages[2].content.map((part) => part.tool_use_id), ['t0', 't1']);
});

test('a failing tool and an unknown tool become results, not crashes', async () => {
  const { status, steps } = await start((n) => (n === 1 ? use(['broken', {}], ['missing', {}]) : say('end')));
  assert.equal(status, 'done');
  assert.deepEqual(steps.map((s) => s.error), [true, true]);
  assert.match(steps[1].result, /Available: ok, broken/);
});

test('a reply cut by the token limit is not reported as done', async () => {
  const { status } = await start(() => ({ ...say('half a sen'), stop_reason: 'max_tokens' }));
  assert.equal(status, 'cut_off');
});

test('other stop reasons keep their name', async () => {
  const { status } = await start(() => ({ ...say(''), stop_reason: 'refusal' }));
  assert.equal(status, 'refusal');
});

test('the step limit ends the run with one last answer without tools', async () => {
  const { status, text, usage, requests } = await start(() => use(['ok', {}]), { guard: createGuard({ maxCalls: 3 }) });
  assert.deepEqual([status, text, usage.calls], ['step limit', 'Partial answer.', 4]);
  assert.deepEqual(requests.at(-1).tool_choice, { type: 'none' });
});

test('the step limit counts model calls, not tool calls', async () => {
  const twenty = Array.from({ length: 20 }, () => ['ok', {}]);
  const { steps } = await start(() => use(...twenty), { guard: createGuard({ maxCalls: 3 }) });
  assert.equal(steps.length, 60);
});

test('the time limit is checked between calls', async () => {
  let clock = 0;
  const slowModel = () => {
    clock += 40_000;
    return use(['ok', {}]);
  };
  const { status } = await start(slowModel, { guard: createGuard({ maxSeconds: 60, now: () => clock }) });
  assert.equal(status, 'time limit');
});

test('a tool that never answers gets an error after its deadline', async () => {
  const slow = withTimeout({ description: 'Hangs', input_schema, run: () => new Promise(() => {}) }, 20);
  const { status, steps } = await start((n) => (n === 1 ? use(['slow', {}]) : say('end')), { tools: { slow } });
  assert.equal(status, 'done');
  assert.match(steps[0].result, /not known whether/);
});

test('detectors tell a loop from slow progress', () => {
  const waiting = [1, 2, 3, 4, 5].map((n) => step('get_job', { id: 1 }, `${n * 20}%`));
  assert.deepEqual([sameCall(waiting), sameCallAndResult(waiting), nothingNew(waiting)], [true, false, false]);

  const pingPong = [1, 2, 3, 4, 5, 6].map((n) => (n % 2 ? step('a', {}, 'x') : step('b', {}, 'y')));
  assert.deepEqual([sameCallAndResult(pingPong), nothingNew(pingPong)], [true, true]);

  const rephrased = ['shoes', 'shoe returns', 'refund', 'policy', 'help'].map((query) => step('search', { query }, '[]'));
  assert.deepEqual([sameCallAndResult(rephrased), nothingNew(rephrased)], [false, true]);

  const failing = [1, 2, 3, 4].map((n) => step('book', { n }, `Error ${n}`, true));
  assert.deepEqual([nothingNew(failing), onlyErrors(failing)], [false, true]);
});

test('the order of fields does not matter', () => {
  const steps = [step('a', { x: 1, y: 2 }, 'r'), step('a', { y: 2, x: 1 }, 'r'), step('a', { x: 1, y: 2 }, 'r')];
  assert.equal(sameCall(steps), true);
});
