/** The example from the first article. A part list where the model has to follow what it finds. */
import { callModel } from './model.mjs';
import { runAgent } from './loop.mjs';

const PARTS = { A: ['B', 'C'], B: ['D'], C: ['D', 'E'], D: [], E: [] };
const PRICES = { A: 65, B: 66, C: 67, D: 68, E: 69 };
const tools = {
  get_part: {
    description: 'Read one part: its price and the ids of the parts it contains',
    input_schema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    run: ({ id }) => {
      if (!PARTS[id]) throw new Error(`No part ${id}`);
      return { id, price: PRICES[id], contains: PARTS[id] };
    },
  },
};
const model = async (body) => {
  const reply = await callModel(body);
  const calls = reply.content.filter(({ type }) => type === 'tool_use').map(({ input }) => input.id);
  console.log(`${reply.usage.input_tokens} tokens in, ${reply.usage.output_tokens} out, ${reply.stop_reason} ${calls.join(', ')}`);
  return reply;
};
const { status, text } = await runAgent({ system: 'You are a helpful assistant.', prompt: 'List all parts that part A is built from, on all levels, with prices.', tools, model, guard: ({ calls }) => calls >= 12 && 'step limit' });
console.log(status, text);
