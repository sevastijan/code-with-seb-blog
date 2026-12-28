/**
 * Compare the estimate "1000 ms / 10 ms = 100 requests per second" with
 * measured waiting times. Requests arrive at random moments, as real users do,
 * or evenly, as many load tests send them.
 */
import { spawn } from 'node:child_process';
import http from 'node:http';

const agent = new http.Agent({ keepAlive: true, maxSockets: Infinity });
const SECONDS = Number(process.env.SECONDS ?? 40);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Send one request and return its duration in milliseconds. */
function request() {
  const start = performance.now();
  return new Promise((resolve, reject) => {
    http.get({ port: 3900, host: '127.0.0.1', agent }, (res) => {
      res.resume().on('end', () => resolve(performance.now() - start));
    }).on('error', reject);
  });
}

/** Seeded random numbers, so every run sends the same traffic. */
function random(seed) {
  let state = seed;
  return () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
}

/** Send traffic at a rate and report latency and the average number of open requests. */
async function run(rate, arrival) {
  const next = random(42);
  const durations = [];
  const pending = [];
  const begin = performance.now();
  let at = 0;
  while (at < SECONDS * 1000) {
    at += arrival === 'random' ? (-Math.log(1 - next()) * 1000) / rate : 1000 / rate;
    const wait = begin + at - performance.now();
    if (wait > 0) await sleep(wait);
    pending.push(request().then((ms) => durations.push(ms)));
  }
  await Promise.all(pending);
  const seconds = (performance.now() - begin) / 1000;
  durations.sort((a, b) => a - b);
  const pick = (p) => Math.round(durations[Math.floor(durations.length * p)]);
  const mean = durations.reduce((a, b) => a + b, 0) / durations.length;
  return { arrival, load: `${rate}%`, median: pick(0.5), p95: pick(0.95), p99: pick(0.99), 'open requests (Little)': ((durations.length / seconds) * mean / 1000).toFixed(1) };
}

const server = spawn(process.execPath, [new URL('server.mjs', import.meta.url).pathname], { env: { ...process.env, WORK_MS: '10' } });
await sleep(500);
const rows = [];
for (const rate of [50, 70, 80, 90, 95]) rows.push(await run(rate, 'random'));
for (const rate of [50, 90]) rows.push(await run(rate, 'even'));
console.table(rows);
server.kill();
agent.destroy();
