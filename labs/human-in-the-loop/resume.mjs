/**
 * A real pause: one process asks, another one answers later. Needs the model server of the agent-loop lab.
 * Usage: node resume.mjs ask, then node resume.mjs answer <run> <approval> yes|no
 */
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { callModel } from '../agent-loop/model.mjs';
import { decide, execute, pause, resumeMessages } from './approvals.mjs';
import { createRefund } from './shop.mjs';

const pool = new pg.Pool();
const refund = createRefund(pool);
const input_schema = { type: 'object', properties: { order: { type: 'string' } }, required: ['order'] };
const NEEDS_APPROVAL = { refund };
const FREE = { get_order: refund.read };
const request = {
  system: 'You handle support tickets of a shop. Read the order, act with the tools, then write a short reply to the customer.',
  tools: [
    { name: 'get_order', description: 'Read an order', input_schema },
    { name: 'refund', description: 'Pay the full total of an order back', input_schema },
  ],
};
const [, , mode, runId, approvalId, answer] = process.argv;

/** Runs the free tools until the model asks for one that needs a person. */
async function untilQuestion(messages) {
  while (true) {
    const reply = await callModel({ ...request, messages });
    const calls = reply.content.filter(({ type }) => type === 'tool_use');
    messages.push({ role: 'assistant', content: reply.content });
    if (!calls.length) return { text: reply.content.map(({ text }) => text).join('') };
    const results = [];
    for (const { id, name, input } of calls.filter((call) => FREE[call.name])) {
      results.push({ type: 'tool_result', tool_use_id: id, content: JSON.stringify(await FREE[name](input)) });
    }
    const call = calls.find(({ name }) => NEEDS_APPROVAL[name]);
    if (call) return { call, shown: await NEEDS_APPROVAL[call.name].read(call.input), saved: await pause(pool, { messages, results, call, shown: await NEEDS_APPROVAL[call.name].read(call.input) }) };
    messages.push({ role: 'user', content: results });
  }
}

if (mode === 'ask') {
  await pool.query(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'));
  await pool.query(`INSERT INTO orders VALUES ('A1', 80, 'delivered')`);
  const { text, call, shown, saved } = await untilQuestion([{ role: 'user', content: 'Order A1 arrived broken. I want my money back.' }]);
  console.log(text ?? `Approve ${call.name} ${JSON.stringify(call.input)}? Facts: ${JSON.stringify(shown)}\nrun ${saved.runId} approval ${saved.approvalId}`);
  const { rows: [size] } = await pool.query('SELECT pg_column_size(messages) AS bytes, jsonb_array_length(messages) AS messages FROM runs');
  console.log(size);
} else {
  console.log('decision counted:', await decide(pool, approvalId, 'eva', answer === 'yes'));
  console.log('action:', await execute(pool, approvalId, NEEDS_APPROVAL));
  const { text } = await untilQuestion(await resumeMessages(pool, runId));
  console.log('reply to the customer:', text);
}
await pool.end();
