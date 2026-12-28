/** Same number of steps, different size of tool results. Exact and free, because the model is a script. */
import { createGuard, costOf } from './limits.mjs';
import { runAgent } from './loop.mjs';
import { say, scripted, use } from './scripted.mjs';

const reader = (tokens) => ({
  read_page: {
    description: 'Read one page',
    input_schema: { type: 'object', properties: { page: { type: 'integer' } } },
    run: ({ page }) => `${page} ${'x'.repeat(tokens * 4)}`,
  },
});
const run = (pages, tokens, guard) => {
  const { model } = scripted((n) => (n <= pages ? use(['read_page', { page: n }]) : say('Done.')));
  const inputs = [];
  const counted = async (body) => {
    const reply = await model(body);
    inputs.push(reply.usage.input_tokens);
    return reply;
  };
  return runAgent({ system: 'Read the pages.', prompt: 'Summarise all pages.', tools: reader(tokens), model: counted, guard }).then((result) => ({ ...result, inputs }));
};
/** The same run with a prompt cache: each call reads what was sent before and writes only the new part. */
const withCache = ({ inputs, usage }) =>
  inputs.reduce((sum, input, i) => sum + (inputs[i - 1] ?? 0) * 0.1 + (input - (inputs[i - 1] ?? 0)) * 2.5, usage.output * 10) / 1e6;
const dollars = (value) => `$${value.toFixed(4)}`;

console.log('Reads one page per call, then answers.');
for (const tokens of [200, 2_000, 10_000]) {
  for (const pages of [5, 10, 20]) {
    const result = await run(pages, tokens);
    const { usage } = result;
    console.log(JSON.stringify({ resultTokens: tokens, pages, calls: usage.calls, input: usage.input, cost: dollars(costOf(usage)), cached: dollars(withCache(result)) }));
  }
}

console.log('Budget of $0.50, pages of 10,000 tokens, one last answer included.');
for (const reserve of [false, true]) {
  const { status, usage } = await run(50, 10_000, createGuard({ maxDollars: 0.5, maxResult: 10_100, reserve }));
  console.log(JSON.stringify({ reserve, status, calls: usage.calls, cost: dollars(costOf(usage)) }));
}
