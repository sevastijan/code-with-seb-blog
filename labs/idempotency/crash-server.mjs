/** Serves one handler over HTTP until somebody kills it. */
import { createServer } from 'node:http';
import { openPool } from './lib.mjs';
import { handlers } from './handlers.mjs';
import { consumers, openConsumer } from './consumers.mjs';

const [kind, name, schema, port] = process.argv.slice(2);
const db = openPool(schema);
const context = kind === 'consumer' ? await openConsumer(db, schema) : { db, provider: openPool(schema) };
const handle = (kind === 'consumer' ? consumers : handlers)[name];

createServer(async (request, response) => {
  const url = new URL(request.url, 'http://localhost');
  try {
    const { status } = await handle(context, url.searchParams.get('key'), url.searchParams.get('order'));
    response.writeHead(status).end();
  } catch {
    response.writeHead(500).end();
  }
}).listen(Number(port), '127.0.0.1');
