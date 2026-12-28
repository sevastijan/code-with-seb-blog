/** Send 100 requests per second on new connections; print failures and the longest outage. */
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';

const [url, seconds] = [process.argv[2], Number(process.argv[3])];
const versions = {}; let failed = 0; let outage = 0; let longest = 0; let lastGood = performance.now();

/** Send one request; a refused connection, an error status or 2 seconds of silence is a failure. */
const get = () => new Promise((resolve) => {
  const request = http.get(url, { agent: false, timeout: 2000 }, (response) => {
    let body = '';
    response.on('data', (part) => { body += part; }).on('end', () => resolve(response.statusCode === 200 ? body : null)).on('error', () => resolve(null));
  });
  request.on('timeout', () => request.destroy()).on('error', () => resolve(null));
});
const pending = [];
for (let i = 0; i < seconds * 100; i++) {
  pending.push(get().then((version) => {
    const now = performance.now();
    if (version === null) { failed++; return; }
    outage = now - lastGood; longest = Math.max(longest, outage); lastGood = now;
    versions[version] = (versions[version] ?? 0) + 1;
  }));
  await sleep(10);
}
await Promise.all(pending);
console.log(`failed ${failed} of ${pending.length}, longest gap ${(longest / 1000).toFixed(1)} s, answers by version ${JSON.stringify(versions)}`);
