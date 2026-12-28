import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const { PORT, VERSION, ON_SIGTERM = 'nothing', BOOT_MS = '2000', DRAIN_MS = '4000' } = process.env;
let ready = false;

const server = http.createServer(async (req, res) => {
  if (req.url === '/ready') return res.writeHead(ready ? 200 : 503).end();
  // Every request does 200 ms of work, like a few database queries.
  await sleep(200);
  // Tells the load balancer not to reuse this connection during a shutdown.
  if (!ready) res.setHeader('connection', 'close');
  res.writeHead(200, { 'content-type': 'text/plain' }).end(VERSION);
});

/** Stops taking new connections, finishes the running requests, then exits. */
function close() {
  server.close(() => process.exit(0));
}

/** Says "not ready" first, waits until the load balancer has seen it, then closes. */
async function drain() {
  ready = false;
  await sleep(Number(DRAIN_MS));
  close();
}

const reactions = { close, drain };
if (reactions[ON_SIGTERM]) process.once('SIGTERM', reactions[ON_SIGTERM]);

// Loading configuration, opening a connection pool, warming a cache.
await sleep(Number(BOOT_MS));
server.listen(Number(PORT), () => {
  ready = true;
});
