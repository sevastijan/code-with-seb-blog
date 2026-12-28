/** Eight things that happen between a question and its answer. Usage: PGHOST=/socket node cases.mjs */
import { readFileSync } from 'node:fs';
import pg from 'pg';
import * as careful from './approvals.mjs';
import { createRefund } from './shop.mjs';
import * as simple from './simple.mjs';

const pool = new pg.Pool({ max: 10 });
const schema = readFileSync(new URL('schema.sql', import.meta.url), 'utf8');
const call = { id: 't1', name: 'refund', input: { order: 'A1' } };
const messages = [{ role: 'user', content: 'Refund A1' }, { role: 'assistant', content: [{ type: 'tool_use', ...call }] }];
const quiet = (promise) => promise.catch(() => null);
const paid = async () => (await pool.query('SELECT coalesce(sum(amount), 0)::int AS sum FROM payments')).rows[0].sum;

/** `right` is the total that should be paid out. The order costs 80. */
export const CASES = {
  'one yes': { right: 80, play: async ({ id, version, tools }) => { await version.decide(pool, id, 'eva', true); await version.execute(pool, id, tools); } },
  'button clicked twice': { right: 80, play: async ({ id, version, tools }) => { const click = async () => { await version.decide(pool, id, 'eva', true); await version.execute(pool, id, tools); }; await Promise.all([click(), click()]); } },
  'one says no, then another says yes': { right: 0, play: async ({ id, version, tools }) => { await version.decide(pool, id, 'eva', false); await version.decide(pool, id, 'tom', true); await version.execute(pool, id, tools); } },
  'yes after the deadline': { right: 0, play: async ({ id, version, tools }) => { await pool.query(`UPDATE approvals SET expires_at = now() - interval '1 minute'`); await version.decide(pool, id, 'eva', true); await version.execute(pool, id, tools); } },
  'the total changed while waiting': { right: 0, play: async ({ id, version, tools }) => { await pool.query('UPDATE orders SET total = 800'); await version.decide(pool, id, 'eva', true); await version.execute(pool, id, tools); } },
  'a colleague refunded it by hand': { right: 80, play: async ({ id, version, tools }) => { await tools.refund.run({ order: 'A1' }); await version.decide(pool, id, 'eva', true); await version.execute(pool, id, tools); } },
  'crash after paying, then a retry': { right: 80, crashAfterPaying: true, play: async ({ id, version, tools }) => { await version.decide(pool, id, 'eva', true); await quiet(version.execute(pool, id, tools)); await version.execute(pool, id, tools); } },
  'two workers pick up the same yes': { right: 80, play: async ({ id, version, tools }) => { await version.decide(pool, id, 'eva', true); await Promise.all([version.execute(pool, id, tools), version.execute(pool, id, tools)]); } },
};

export async function playCase(version, { play, crashAfterPaying }) {
  await pool.query(schema);
  await pool.query(`INSERT INTO orders VALUES ('A1', 80, 'delivered')`);
  const tools = { refund: createRefund(pool, { crashAfterPaying }) };
  const { runId, approvalId } = await careful.pause(pool, { messages, call, shown: await tools.refund.read(call.input) });
  await play({ id: approvalId, version, tools });
  const next = await careful.resumeMessages(pool, runId);
  return { paid: await paid(), told: next?.at(-1).content[0].content };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  for (const [name, scenario] of Object.entries(CASES)) {
    const before = await playCase(simple, scenario);
    const after = await playCase(careful, scenario);
    console.log(`${name} | right ${scenario.right} | simple ${before.paid} | careful ${after.paid} | ${after.told}`);
  }
}
export const close = () => pool.end();
if (process.argv[1] === new URL(import.meta.url).pathname) await close();
