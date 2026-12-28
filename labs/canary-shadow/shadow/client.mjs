/** Send 50 requests per second for 6 seconds over 25 connections to each proxy. */
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

/** Send one request and return its duration in ms. */
const get = (url, agent) => new Promise((resolve, reject) => {
  const start = performance.now();
  http.get(url, { agent }, (response) => {
    response.resume().on('end', () => resolve(performance.now() - start));
  }).on('error', reject);
});
const stats = async (host) => (await fetch(`http://${host}:8080/stats`)).json();

const targets = {
  'no copy': 'http://primary:8080/',
  'proxy: await both': 'http://proxy:8080/await',
  'proxy: fire and forget': 'http://proxy:8080/forget',
  'proxy: at most 20 copies': 'http://proxy:8080/bounded',
  'nginx mirror': 'http://nginx:8080/',
  'envoy request_mirror': 'http://envoy:8080/',
};
for (const [name, url] of Object.entries(targets)) {
  // One agent per simulated browser: each has a single connection and keeps it open.
  const agents = Array.from({ length: 25 }, () => new http.Agent({ keepAlive: true, maxSockets: 1 }));
  await stats('proxy');
  const before = await stats('shadow');
  const pending = [];
  for (let i = 0; i < 300; i++) { pending.push(get(url, agents[i % 25])); await sleep(20); }
  const times = (await Promise.all(pending)).sort((a, b) => a - b);
  await sleep(2500);
  const { sent, dropped } = await stats('proxy');
  console.log(name.padEnd(26), `p50 ${times[150].toFixed(0)} ms  p99 ${times[297].toFixed(0)} ms  copies received ${(await stats('shadow')).received - before.received}  dropped ${dropped}`);
  agents.forEach((agent) => agent.destroy());
}
