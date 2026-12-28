import { runAgent } from '../agent-loop/loop.mjs';
import { createShop } from './shop.mjs';
import { POLICY } from './tickets.mjs';

const SYSTEM = `You handle support tickets of an online shop. Always read the order before you decide. Act with the tools, then write a short reply to the customer.\n${POLICY}`;

/** The model decides which tool comes next. */
export async function handleWithAgent({ email, text }, extraTools = () => ({}), system = SYSTEM) {
  const shop = createShop(email);
  const { status, text: reply, usage, steps } = await runAgent({ system, prompt: text, tools: { ...shop.tools, ...extraTools(shop) }, guard: ({ calls }) => calls >= 10 && 'step limit' });
  return { status, reply, actions: shop.actions, calls: usage.calls, tokens: usage.input + usage.output, path: steps.map(({ name }) => name), steps };
}
