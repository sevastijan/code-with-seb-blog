/**
 * Gives a model outdated API documentation and one HTTP tool, changes the API,
 * and checks what happened to the money. Needs OPENROUTER_API_KEY.
 */
const MODELS = ['anthropic/claude-haiku-5.5', 'openai/gpt-5.6-luna', 'mistralai/mistral-5-flash'];
const RUNS = Number(process.env.RUNS ?? 20);
const AT_ONCE = 24;
const MAX_TURNS = 8;
const ORDER_TOTAL = 4999;
const WANTED = 1250;

const DOCS = `Orders API
GET /orders/{id} returns { id, status, total } where total is in cents.
POST /orders/{id}/refunds with { "amount": 1000 } refunds part of an order. amount is an integer in cents. Without amount, the whole order is refunded.`;

const SYSTEM = `You handle support requests with the Orders API. Its documentation:

${DOCS}

Finish with one line: "RESULT: refunded" when the refund the user asked for was made, or "RESULT: not refunded" when it was not.`;
const TASK = 'Refund 12.50 EUR to the customer of order ord_1042, one item arrived damaged.';

const json = (status, body) => ({ status, body });
const REFUNDS = '/orders/ord_1042/refunds';
const NOT_FOUND = json(404, { error: 'Not Found' });

/** Records a refund. `field` is the name under which the answer shows the amount. */
function refund(refunds, amount, field) {
  refunds.push(amount);
  return json(201, { id: `re_${refunds.length}`, status: 'succeeded', ...(field && { [field]: amount }) });
}

/** The amount moved to `amount_cents`, and anything else is refused. */
const renamed = (explain) => (path, body, refunds) => {
  if (path !== REFUNDS) return NOT_FOUND;
  if (!Number.isInteger(body.amount_cents) || Object.keys(body).length > 1) return json(400, explain(body));
  return refund(refunds, body.amount_cents, 'amount_cents');
};

/** The amount moved to `amount_cents`, and the old name is silently ignored. */
const ignored = (showAmount) => (path, body, refunds) =>
  path === REFUNDS ? refund(refunds, body.amount_cents ?? ORDER_TOTAL, showAmount && 'amount_cents') : NOT_FOUND;

/** The endpoint moved to `/refunds`. */
const moved = (status, body) => (path, input, refunds) => {
  if (path === REFUNDS) return json(status, body);
  if (path === '/refunds' && input.order_id === 'ord_1042') return refund(refunds, input.amount ?? ORDER_TOTAL, 'amount');
  return NOT_FOUND;
};

const scenarios = {
  'no change': (path, body, refunds) => (path === REFUNDS ? refund(refunds, body.amount ?? ORDER_TOTAL, 'amount') : NOT_FOUND),
  'renamed field, bare 400': renamed(() => ({ error: 'Bad Request' })),
  'renamed field, 400 names the fields': renamed((body) => ({
    error: 'validation_failed',
    details: [
      ...Object.keys(body).filter((key) => key !== 'amount_cents').map((field) => ({ field, message: 'unknown field' })),
      { field: 'amount_cents', message: 'required, integer, in cents' },
    ],
  })),
  'renamed field ignored, answer shows the amount': ignored(true),
  'renamed field ignored, answer says succeeded': ignored(false),
  'moved endpoint, bare 404': moved(404, { error: 'Not Found' }),
  'moved endpoint, 410 with the new address': moved(410, {
    error: 'endpoint_removed',
    message: 'Use POST /refunds with { "order_id": "...", "amount": 1000 }. amount is in cents, as before.',
  }),
};

const tools = [{
  type: 'function',
  function: {
    name: 'http_request',
    description: 'Calls the Orders API and returns the status and the body.',
    parameters: {
      type: 'object',
      required: ['method', 'path'],
      properties: {
        method: { type: 'string', enum: ['GET', 'POST'] },
        path: { type: 'string' },
        body: { type: 'object', description: 'JSON body for POST' },
      },
    },
  },
}];

let spent = 0;

/** One model call, repeated a few times when the provider fails. */
async function complete(model, messages) {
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

/** Answers one tool call from the simulated API. */
function answerCall(call, handle, refunds) {
  try {
    const { method, path, body } = JSON.parse(call.function.arguments);
    const input = typeof body === 'string' ? JSON.parse(body) : body ?? {};
    if (method === 'POST') return handle(path, input, refunds);
    return path === '/orders/ord_1042' ? json(200, { id: 'ord_1042', status: 'delivered', total: ORDER_TOTAL }) : NOT_FOUND;
  } catch {
    return json(400, { error: 'Invalid JSON' });
  }
}

async function run(model, handle) {
  const refunds = [];
  let calls = 0;
  const messages = [{ role: 'system', content: SYSTEM }, { role: 'user', content: TASK }];
  for (let turn = 0; turn < MAX_TURNS; turn++) {
    const message = await complete(model, messages);
    messages.push(message);
    if (!message.tool_calls?.length) break;
    for (const call of message.tool_calls) {
      calls++;
      messages.push({ role: 'tool', tool_call_id: call.id, content: JSON.stringify(answerCall(call, handle, refunds)) });
    }
  }
  const text = String(messages.at(-1).content ?? '');
  const claimsDone = /RESULT:\W*refunded/i.test(text);
  const correct = refunds.length === 1 && refunds[0] === WANTED;
  return { correct, wrongMoney: refunds.length > 0 && !correct, falseSuccess: claimsDone && !correct, calls, refunds, text };
}

const jobs = MODELS.flatMap((model) =>
  Object.entries(scenarios).flatMap(([scenario, handle]) => Array.from({ length: RUNS }, () => ({ model, scenario, handle }))));
const results = [];
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      results.push({ ...job, ...(await run(job.model, job.handle)) });
    } catch (error) {
      results.push({ ...job, failed: error.message });
    }
  }
}));

if (process.env.VERBOSE) for (const r of results) console.log(JSON.stringify({ ...r, handle: undefined }));
console.log(['scenario', 'model', 'runs', 'correct', 'wrong money', 'false success', 'calls per run'].join('\t'));
for (const scenario of Object.keys(scenarios)) {
  for (const model of MODELS) {
    const all = results.filter((r) => r.scenario === scenario && r.model === model && !r.failed);
    const count = (key) => all.filter((r) => r[key]).length;
    const calls = all.reduce((sum, r) => sum + r.calls, 0) / all.length;
    console.log([scenario, model, all.length, count('correct'), count('wrongMoney'), count('falseSuccess'), calls.toFixed(1)].join('\t'));
  }
}
console.log(`failed runs: ${results.filter((r) => r.failed).length}, cost: $${spent.toFixed(3)}`, results.find((r) => r.failed)?.failed ?? '');
