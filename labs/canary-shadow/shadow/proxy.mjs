/** Three ways to copy a request in application code: /await, /forget and /bounded. */
import http from 'node:http';

const [primary, shadow] = [process.env.PRIMARY, process.env.SHADOW];
const LIMIT = 20;
let running = 0; let sent = 0; let dropped = 0;

/** Call the shadow version; its errors never reach the user. */
const callShadow = () => {
  sent++;
  return fetch(shadow, { signal: AbortSignal.timeout(5000) }).then((r) => r.text()).catch(() => null);
};

/** Copy the request only while fewer than LIMIT copies are running. */
const bounded = () => {
  if (running >= LIMIT) { dropped++; return; }
  running++;
  callShadow().finally(() => { running--; });
};

http.createServer(async (request, response) => {
  if (request.url === '/stats') {
    response.end(JSON.stringify({ sent, dropped }));
    sent = 0; dropped = 0;
    return;
  }
  const answer = fetch(primary).then((r) => r.text());
  if (request.url === '/await') await Promise.all([answer, callShadow()]);
  if (request.url === '/forget') callShadow();
  if (request.url === '/bounded') bounded();
  response.setHeader('content-type', 'application/json').end(await answer);
}).listen(8080);
