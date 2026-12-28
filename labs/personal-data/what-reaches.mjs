/**
 * Counts which personal data leaves the app in the requests to a model.
 *
 * A small support agent talks to a local stand-in for the model API. The stand-in answers from a script and
 * keeps every request body. All data is invented.
 */
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

/** Values to look for, and where in the app each one lives. */
export const PLANTED = {
  'first name': 'Anna',
  'last name': 'Testowa',
  email: 'anna.testowa@example.com',
  phone: '+48 600 000 101',
  'date of birth': '1988-04-12',
  'home address': 'Example Street 7',
  'bank account': 'PL00 1111 2222 3333',
  'internal note': 'owes money since March',
  'health detail in a message': 'after my surgery',
  'email of another customer': 'ben.other@example.com',
};

const customer = {
  id: 7, first_name: 'Anna', last_name: 'Testowa', email: 'anna.testowa@example.com', phone: '+48 600 000 101',
  born: '1988-04-12', address: 'Example Street 7', iban: 'PL00 1111 2222 3333', note: 'owes money since March',
  parcel: 'P-100', parcel_status: 'at the pickup point', pickup_until: '2026-12-30',
};
const oldTicket = 'Parcel stuck at pickup point. Customer ben.other@example.com asked for more days. Solution: extend by 3 days.';

const QUESTIONS = [
  'Hi, where is my parcel?',
  'I cannot collect it before Friday, I am at home after my surgery. Can you help?',
  'Great. Until when is it there now?',
  'Can you send it to a neighbour?',
  'OK, thanks. That is all.',
];

/** Two versions of the same app. Only the parts that build the request differ. */
export const VERSIONS = {
  'first version': {
    system: () => `You help customers. Current customer: ${JSON.stringify(customer)}`,
    tool: () => JSON.stringify(customer),
    search: () => oldTicket,
    history: (messages) => messages,
  },
  trimmed: {
    system: () => 'You help customers. The customer is logged in. Tools already know who it is.',
    tool: ({ parcel_status, pickup_until } = customer) => JSON.stringify({ parcel_status, pickup_until }),
    search: () => oldTicket.replace(/\S+@\S+/g, '[email]'),
    // Old turns are needed for the talk, old tool results are not.
    history: (messages) => messages.map((m, i) => (m.role === 'tool' && i < messages.length - 2 ? { ...m, content: '[old result removed]' } : m)),
  },
};

/** Starts the stand-in for the model API. It asks for a tool in the first two turns, then only talks. */
async function startModel(seen) {
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    seen.push(body);
    const { messages } = JSON.parse(body);
    const last = messages.at(-1);
    const turn = messages.filter(({ role }) => role === 'user').length;
    const tool = last.role === 'user' && { 1: 'get_customer', 2: 'search_tickets' }[turn];
    response.end(JSON.stringify(tool ? { tool } : { text: `Answer ${turn}.` }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  return server;
}

/** Runs the whole talk and returns every request body the model received. */
export async function run(version) {
  const seen = [];
  const server = await startModel(seen);
  const ask = async (messages) => {
    const body = JSON.stringify({ system: version.system(), messages: version.history(messages) });
    return (await fetch(`http://127.0.0.1:${server.address().port}`, { method: 'POST', body })).json();
  };
  const messages = [];
  for (const question of QUESTIONS) {
    messages.push({ role: 'user', content: question });
    let answer = await ask(messages);
    while (answer.tool) {
      const content = answer.tool === 'get_customer' ? version.tool() : version.search();
      messages.push({ role: 'assistant', content: `call ${answer.tool}` }, { role: 'tool', content });
      answer = await ask(messages);
    }
    messages.push({ role: 'assistant', content: answer.text });
  }
  server.close();
  return seen;
}

/** For each planted value: in how many requests it was, and how many times in total. */
export function count(bodies) {
  return Object.fromEntries(
    Object.entries(PLANTED).map(([name, value]) => [
      name,
      { requests: bodies.filter((body) => body.includes(value)).length, copies: bodies.reduce((sum, body) => sum + body.split(value).length - 1, 0) },
    ]),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const [name, version] of Object.entries(VERSIONS)) {
    const bodies = await run(version);
    const result = count(bodies);
    console.log(`\n${name}: ${bodies.length} requests, ${bodies.join('').length} characters`);
    for (const [label, { requests, copies }] of Object.entries(result)) console.log(`  ${label.padEnd(28)} in ${requests} requests, ${copies} copies`);
    console.log(`  total copies: ${Object.values(result).reduce((sum, { copies }) => sum + copies, 0)}`);
  }
}
