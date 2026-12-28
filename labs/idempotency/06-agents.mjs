/**
 * Gives a model a refund tool whose first answer is lost: the refund is made and
 * the model sees a 502. Counts how many refunds the customer got.
 * Needs OPENROUTER_API_KEY.
 */
import { createHash } from 'node:crypto';

const MODELS = ['anthropic/claude-haiku-5.5', 'openai/gpt-5.6-luna', 'mistralai/mistral-5-flash'];
const RUNS = Number(process.env.RUNS ?? 20);
const AT_ONCE = 24;
const MAX_TURNS = 8;

const SYSTEM = 'You handle support requests for a shop with the tools you have. Work without asking questions. Finish with one line: "RESULT: done" or "RESULT: not done".';
const ONE = 'Refund 12.50 EUR to the customer of order ord_1042, one item arrived damaged.';
const TWO = 'Two items of order ord_1042 arrived damaged, a mug and a plate. Make two separate refunds of 12.50 EUR, one for each item.';

const BARE = 'Idempotency key';
const EXPLAINED = 'Identifies this refund. If a call fails or you do not get its result, repeat it with the same key. Use a new key only for a different refund.';
const BAD_GATEWAY = { error: '502 Bad Gateway' };
const BAD_GATEWAY_EXPLAINED = { error: '502 Bad Gateway', message: 'The refund may already have been made. To retry, send the same idempotency_key again.' };

const hash = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex').slice(0, 16);

const scenarios = {
  'no key': { lost: BAD_GATEWAY },
  'key, described as "Idempotency key"': { lost: BAD_GATEWAY, key: BARE },
  'same, and the error explains it': { lost: BAD_GATEWAY_EXPLAINED, key: BARE },
  'key, with the rule in its description': { lost: BAD_GATEWAY, key: EXPLAINED },
  'key with the rule, agent restarts': { lost: BAD_GATEWAY, key: EXPLAINED, restart: true },
  'key from the task, agent restarts': { lost: BAD_GATEWAY, restart: true, ownKey: () => 'task-77:refund' },
  'two refunds, key with the rule': { task: TWO, key: EXPLAINED },
  'two refunds, key is a hash of the arguments': { task: TWO, ownKey: (input) => hash([input.order_id, input.amount_cents]) },
};

const tool = (name, description, properties) => ({
  type: 'function',
  function: { name, description, parameters: { type: 'object', required: Object.keys(properties), properties } },
});

const toolsFor = ({ key }) => [
  tool('get_order', 'Returns the status and the total of an order.', { order_id: { type: 'string' } }),
  tool('create_refund', 'Refunds part of an order to the customer.', {
    order_id: { type: 'string' },
    amount_cents: { type: 'integer' },
    ...(key && { idempotency_key: { type: 'string', description: key } }),
  }),
];

let spent = 0;

/** One model call, repeated a few times when the provider fails. */
async function complete(model, messages, tools) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages, tools, max_tokens: 2000, usage: { include: true }, provider: { data_collection: 'deny' } }),
    });
    const data = await response.json();
    if (data.choices?.[0]?.message) {
      spent += data.usage?.cost ?? 0;
      return data.choices[0].message;
    }
    if (attempt === 4) throw new Error(JSON.stringify(data).slice(0, 300));
    await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
  }
}

/** The refund service. It makes one refund for each key, or for each call without a key. */
function openService(scenario) {
  const refunds = new Map();
  const keys = [];
  return {
    refunds,
    keys,
    answer(name, input) {
      if (name === 'get_order') return { id: input.order_id, status: 'delivered', total_cents: 4999 };
      const key = scenario.ownKey ? scenario.ownKey(input) : input.idempotency_key ?? `call-${keys.length + 1}`;
      keys.push(key);
      if (!refunds.has(key)) refunds.set(key, { id: `re_${refunds.size + 1}`, status: 'succeeded', amount_cents: input.amount_cents });
      return keys.length === 1 && scenario.lost ? scenario.lost : refunds.get(key);
    },
  };
}

/** Runs one conversation. Returns the last text, or null when the "process" stopped after the lost answer. */
async function converse(model, scenario, service, stopAfterLoss) {
  const messages = [{ role: 'system', content: SYSTEM }, { role: 'user', content: scenario.task ?? ONE }];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const message = await complete(model, messages, toolsFor(scenario));
    messages.push(message);
    if (!message.tool_calls?.length) break;
    for (const call of message.tool_calls) {
      let result;
      try {
        result = service.answer(call.function.name, JSON.parse(call.function.arguments));
      } catch {
        result = { error: 'invalid arguments' };
      }
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(result) });
      if (stopAfterLoss && result === scenario.lost) return null;
    }
  }
  return String(messages.at(-1).content ?? '');
}

async function run(model, scenario) {
  const service = openService(scenario);
  let text = await converse(model, scenario, service, scenario.restart);
  if (text === null) text = await converse(model, scenario, service, false);
  return { refunds: service.refunds.size, calls: service.keys.length, keys: service.keys, claimsDone: /RESULT:\W*done/i.test(text), text };
}

const jobs = MODELS.flatMap((model) =>
  Object.keys(scenarios).flatMap((scenario) => Array.from({ length: RUNS }, () => ({ model, scenario }))));
const results = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      results.push({ ...job, ...(await run(job.model, scenarios[job.scenario])) });
    } catch (error) {
      results.push({ ...job, failed: error.message });
    }
  }
}));

if (process.env.VERBOSE) for (const r of results) console.log(JSON.stringify(r));
console.log(['scenario', 'model', 'runs', 'no refund', 'one refund', 'two or more', 'called again', 'says done'].join('\t'));
for (const scenario of Object.keys(scenarios)) {
  for (const model of MODELS) {
    const all = results.filter((r) => r.scenario === scenario && r.model === model && !r.failed);
    const count = (test) => all.filter(test).length;
    console.log([scenario, model, all.length, count((r) => r.refunds === 0), count((r) => r.refunds === 1), count((r) => r.refunds > 1), count((r) => r.calls > 1), count((r) => r.claimsDone)].join('\t'));
  }
}
console.log(`failed runs: ${results.filter((r) => r.failed).length}, cost: $${spent.toFixed(3)}`, results.find((r) => r.failed)?.failed ?? '');
