/**
 * Where to put the approval? Counts questions and mistakes for each place, on recorded runs of the agent.
 * Usage: node gates.mjs [runs.jsonl]
 */
import { readFileSync } from 'node:fs';
import { decide } from '../agent-or-workflow/workflow.mjs';
import { ORDERS, TICKETS } from '../agent-or-workflow/tickets.mjs';

const runs = readFileSync(process.argv[2] ?? new URL('../agent-or-workflow/results/agent-1.jsonl', import.meta.url), 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const orderOf = (action) => ORDERS.find(({ id }) => id === action.split(' ')[1]);

/** Each gate says for one action of the agent if a person has to look at it first. */
const GATES = {
  'no approval': () => false,
  'refunds over 50': (action) => action.startsWith('refund') && orderOf(action).total > 50,
  'refunds that break the rule in code': (action) => action.startsWith('refund') && decide(orderOf(action), 'arrived_damaged').action !== 'refund',
  'every refund': (action) => action.startsWith('refund'),
  'every change': () => true,
};

const actions = runs.flatMap(({ actions, expect }) => actions.map((action) => ({ action, right: expect.includes(action) })));
const missed = runs.flatMap(({ actions, expect }) => expect.filter((action) => !actions.includes(action)));
const reads = runs.reduce((sum, { path }) => sum + path.length, 0) - actions.length;
console.log(`${TICKETS.length} tickets, ${actions.length} changes, ${actions.filter(({ right }) => !right).length} of them wrong, ${missed.length} right actions never proposed, ${reads} reads`);
for (const [name, gate] of Object.entries(GATES)) {
  const asked = actions.filter(({ action }) => gate(action));
  const caught = asked.filter(({ right }) => !right).length;
  const wrong = actions.filter(({ right }) => !right).length;
  console.log(`${name} | questions ${asked.length} | wrong changes caught ${caught} of ${wrong}`);
}
