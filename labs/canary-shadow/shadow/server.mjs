/** A service that answers after DELAY ms and counts what it receives. */
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const delay = Number(process.env.DELAY ?? 10);
let received = 0; let active = 0; let peak = 0;

http.createServer(async (request, response) => {
  if (request.url === '/stats') return response.end(JSON.stringify({ received, active, peak }));
  received++; active++; peak = Math.max(peak, active);
  request.resume();
  await sleep(delay);
  active--;
  response.setHeader('content-type', 'application/json').end('{"ok":true}');
}).listen(8080);
