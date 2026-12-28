/** A web service that needs two seconds to start and closes cleanly on SIGTERM. */
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const version = process.env.VERSION ?? '1';
await sleep(2000); // connecting to the database, warming caches
const server = http.createServer(async (request, response) => {
  if (request.url === '/crash') process.exit(1);
  if (request.url === '/hang') for (;;); // an endless loop: the process lives and answers nothing
  await sleep(20);
  response.end(version);
}).listen(3000);
process.on('SIGTERM', () => server.close(() => process.exit(0)));
