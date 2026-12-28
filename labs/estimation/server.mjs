/**
 * A service with a known capacity: one process, and each request needs a fixed
 * amount of CPU work. WORK_MS=10 means that 100 requests per second are 100% load.
 */
import { createServer } from 'node:http';

const WORK_MS = Number(process.env.WORK_MS ?? 10);

/** Keep the CPU busy for a number of milliseconds. */
function work(ms) {
  const end = performance.now() + ms;
  while (performance.now() < end);
}

const server = createServer((_req, res) => { work(WORK_MS); res.end('ok'); });
server.keepAliveTimeout = 0; // the test keeps many connections open
server.listen(3900, '127.0.0.1');
