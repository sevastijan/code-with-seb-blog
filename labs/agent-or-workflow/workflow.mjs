import { callModel } from '../agent-loop/model.mjs';
import { handleWithAgent } from './agent.mjs';
import { createShop } from './shop.mjs';
import { TODAY } from './tickets.mjs';

const PROBLEMS = ['arrived_damaged', 'changed_mind', 'question', 'other'];
const LABEL = `Read a support ticket. What is it about? Answer with one of these and nothing else: ${PROBLEMS.join(', ')}.`;
const EXTRACT = `Read a support ticket. Answer with JSON only: {"orders": ["A000"], "problem": "..."}.
"orders" lists the order numbers in the text, or is empty. "problem" is one of: ${PROBLEMS.join(', ')}.`;
const DAY = 86_400_000;

const textOf = ({ content }) => content.filter(({ type }) => type === 'text').map(({ text }) => text).join('');
const ask = (use, system, text) => use({ system, messages: [{ role: 'user', content: text }], temperature: 0 }).then(textOf);

/** Step 1. The two ways return the same fields, or null when the answer can't be used. */
const READERS = {
  /** The model reads everything. The first version. */
  async model(text, use) {
    const raw = await ask(use, EXTRACT, text);
    try {
      const { orders, problem } = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      return Array.isArray(orders) && PROBLEMS.includes(problem) ? { orders, problem } : null;
    } catch {
      return null;
    }
  },
  /** Code finds the numbers, and the model only says what the ticket is about. The second version. */
  async code(text, use) {
    const problem = (await ask(use, LABEL, text)).trim();
    return PROBLEMS.includes(problem) ? { orders: [...new Set(text.match(/\bA\d{3}\b/g))], problem } : null;
  },
};

/** Step 2, code: the refund rule. */
export function decide({ total, delivered }, problem) {
  if (problem !== 'arrived_damaged') return { action: null, reason: problem === 'question' ? 'answer the question' : 'no refund, point to the return form' };
  const days = delivered ? (Date.parse(TODAY) - Date.parse(delivered)) / DAY : Infinity;
  if (days > 30) return { action: null, reason: 'no refund, delivered more than 30 days ago' };
  return total > 100 ? { action: 'escalate', reason: 'a colleague will decide' } : { action: 'refund', reason: 'the full total is refunded' };
}

/** The path is fixed in code. The model reads the ticket and writes the reply. */
export async function handleWithWorkflow({ email, text }, { numbersFrom = 'code' } = {}) {
  const shop = createShop(email);
  const usage = { calls: 0, tokens: 0 };
  const use = async (body) => {
    const reply = await callModel(body);
    usage.calls += 1;
    usage.tokens += reply.usage.input_tokens + reply.usage.output_tokens;
    return reply;
  };
  const end = (status, reply = '') => ({ status, reply, actions: shop.actions, ...usage });

  const fields = await READERS[numbersFrom](text, use);
  if (!fields) return end('unclear');
  if (fields.orders.length !== 1) return end('not_one_order');
  let order;
  try {
    order = shop.find(fields.orders[0]);
  } catch {
    return end('order_not_found');
  }
  const { action, reason } = decide(order, fields.problem);
  if (action) await shop.tools[action].run({ id: order.id });
  const facts = JSON.stringify({ order, decision: reason });
  return end('done', textOf(await use({ system: `Write a short, polite reply to the customer. Use only these facts: ${facts}`, messages: [{ role: 'user', content: text }] })));
}

/** Usual tickets take the fixed path. What it can't handle goes to the agent, before anything was changed. */
export async function handleHybrid(ticket) {
  const first = await handleWithWorkflow(ticket);
  if (first.status === 'done') return { ...first, by: 'workflow' };
  const second = await handleWithAgent(ticket);
  return { ...second, calls: first.calls + second.calls, tokens: first.tokens + second.tokens, by: 'agent' };
}
