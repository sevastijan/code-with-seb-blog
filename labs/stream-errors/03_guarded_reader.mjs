/**
 * The same six endings with a reader that accepts an answer only after a normal stop.
 * Usage: node 03_guarded_reader.mjs
 */
import OpenAI from 'openai';

import { readToTheEnd } from './guarded.mjs';
import { startServer } from './server.mjs';

const server = await startServer();
for (const ending of ['full', 'limit', 'error', 'end', 'cut', 'silence']) {
  const client = new OpenAI({ baseURL: `${server.url}/${ending}`, apiKey: 'none', maxRetries: 0 });
  const abort = new AbortController();
  const events = await client.chat.completions.create({ model: 'fake', messages: [{ role: 'user', content: 'Can I return the bag?' }], stream: true }, { signal: abort.signal });
  const outcome = await readToTheEnd(events, { onText: () => {}, idleMs: 500 }).then((text) => `complete, ${text.split(' ').length} words`, (error) => `${error.message}, ${error.text.split(' ').length} words saved`);
  abort.abort();
  console.log(ending.padEnd(10), outcome);
}
server.stop();
process.exit(0);
