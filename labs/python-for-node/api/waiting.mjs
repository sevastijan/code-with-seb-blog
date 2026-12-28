/** Send 100 requests at once to each path and time /health meanwhile. */
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const [base, ...paths] = process.argv.slice(2);
const agent = new http.Agent({ keepAlive: true, maxSockets: 200, maxFreeSockets: 200 });

/** Send one GET request and return its status and duration in ms. */
const get = (path) => new Promise((resolve, reject) => {
  const start = performance.now();
  http.get(base + path, { agent }, (response) => {
    response.resume().on('end', () => resolve({ status: response.statusCode, ms: performance.now() - start }));
  }).on('error', reject);
});

await Promise.all(Array.from({ length: 120 }, () => get('/health')));
for (const path of paths) {
  for (let round = 0; round < 3; round++) {
    const start = performance.now();
    const work = Array.from({ length: 100 }, () => get(path));
    await sleep(20);
    const health = await get('/health');
    const results = await Promise.all(work);
    if (results.some(({ status }) => status !== 200)) throw new Error('unexpected status');
    console.log(`${path.padEnd(16)} all ${((performance.now() - start) / 1000).toFixed(2)}s  health ${health.ms.toFixed(0)} ms`);
  }
}
agent.destroy();
