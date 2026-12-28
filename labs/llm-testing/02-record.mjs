/** Records real replies of a hosted model, exactly as they come over the network. Uses free models only. */
import { writeFileSync } from 'node:fs';
import { scrub } from './recording.mjs';

const MODELS = (process.env.LAB_MODELS ?? 'google/gemma-4-31b-it:free,z-ai/glm-5.3:free,nvidia/nemotron-3.5-lightning:free').split(',');
const tools = [{ type: 'function', function: { name: 'get_order', description: 'Returns the status of an order', parameters: { type: 'object', properties: { orderId: { type: 'string' }, note: { type: 'string', description: 'One sentence about why you look it up' } }, required: ['orderId', 'note'] } } }];
const user = (content) => [{ role: 'user', content }];
const CASES = {
  text: { messages: user('Say in one sentence what a parcel is.') },
  json: { messages: user('Reply with JSON {"answer": string, "sources": [number]}. Passage [1]: Goods can be returned within 30 days. Question: How long can I return goods?') },
  tool: { tools, messages: user('Where is my order o1? Use the tool.') },
  cut: { max_tokens: 12, messages: user('Explain in 200 words how a parcel gets from the shop to the customer.') },
  stream: { stream: true, messages: user('Write exactly this line: Zażółć gęślą jaźń. 你好。') },
  streamTool: { stream: true, tools, messages: user('Where is my order o1? Use the tool.') },
  badModel: { model: 'nobody/no-such-model', messages: user('Hi') },
};
for (const model of MODELS) {
  for (const [name, body] of Object.entries(CASES)) {
    if (process.argv[2] && process.argv[2] !== name) continue;
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer injected-by-proxy' },
      body: JSON.stringify({ model, ...body }), signal: AbortSignal.timeout(60000),
    }).catch((error) => ({ status: 0, headers: new Headers(), text: async () => error.message }));
    const text = await response.text();
    const label = `${model.split('/')[1].replace(/[^a-z0-9.]+/gi, '-')}.${name}`;
    writeFileSync(`recordings/${label}.json`, JSON.stringify({ request: { model, ...body }, status: response.status, type: response.headers.get('content-type'), body: scrub(text) }, null, 1));
    console.log(label, response.status, text.length, 'bytes', text.trim().slice(0, 100).replace(/\s+/g, ' '));
  }
}
