/** The loop from most tutorials, next to the one in loop.mjs, in five bad moments. */
import { runAgent } from './loop.mjs';
import { say, scripted, use } from './scripted.mjs';

async function naiveAgent({ prompt, tools, model }) {
  const messages = [{ role: 'user', content: prompt }];
  while (true) {
    const reply = await model({ messages });
    if (reply.stop_reason !== 'tool_use') return reply.content[0].text;
    messages.push({ role: 'assistant', content: reply.content });
    const results = [];
    for (const { id, name, input } of reply.content.filter(({ type }) => type === 'tool_use')) {
      results.push({ type: 'tool_result', tool_use_id: id, content: JSON.stringify(await tools[name].run(input)) });
    }
    messages.push({ role: 'user', content: results });
  }
}

const input_schema = { type: 'object', properties: {} };
const fail = () => {
  throw new Error('timeout of the shop');
};
const tools = { ok: { description: 'Works', input_schema, run: () => 'fine' }, broken: { description: 'Fails', input_schema, run: fail } };
const once = (reply) => (n) => (n === 1 ? reply : say('I could not read the order.'));
const CASES = {
  'a tool throws': once(use(['broken', {}])),
  'the model invents a tool': once(use(['get_weather', {}])),
  'the answer is cut by max_tokens': () => ({ ...say('The refund period is'), stop_reason: 'max_tokens' }),
  'the model refuses': () => ({ stop_reason: 'refusal', content: [] }),
  'the model never stops': () => use(['ok', {}]),
};

for (const [name, script] of Object.entries(CASES)) {
  const guarded = (limit) => {
    const { model, requests } = scripted(script);
    return async (body) => {
      if (requests.length >= limit) throw new Error(`still running after ${limit} calls`);
      return model(body);
    };
  };
  const naive = await naiveAgent({ prompt: 'p', tools, model: guarded(100) }).catch((error) => `CRASH ${error.message}`);
  const { status, text } = await runAgent({ system: '', prompt: 'p', tools, model: guarded(100), guard: ({ calls }) => calls >= 10 && 'step limit' });
  console.log(`${name}\n  naive: ${naive}\n  loop:  ${status}: ${text}`);
}
