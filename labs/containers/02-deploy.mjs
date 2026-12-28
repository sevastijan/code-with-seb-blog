/**
 * Replaces version 1 with version 2 under steady traffic, in several ways,
 * and counts the requests that failed. Run on Linux, because the containers
 * use the host network: node 02-deploy.mjs [seconds of traffic]
 */
import { execFile } from 'node:child_process';
import http from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import { promisify } from 'node:util';

const exec = promisify(execFile);
const IMAGE = 'node:26-slim';
const RATE = 100;
const SECONDS = Number(process.argv[2] ?? 20);
const RUN = Date.now().toString(36);
const dir = new URL('./deploy/', import.meta.url).pathname;
const agent = new http.Agent({ keepAlive: true, maxSockets: 200 });

/** Calls the docker command line and returns its output. */
const docker = async (...args) => (await exec('docker', args)).stdout.trim();

let stopSeconds = 0;

/** Stops the old version and remembers how long that took. */
async function stop(container) {
  const started = performance.now();
  await docker('stop', container);
  stopSeconds = (performance.now() - started) / 1000;
}

/** Starts one version of the service in one of the two slots of the load balancer. */
function start(version, port, { onSigterm = 'nothing', command = ['node', 'server.mjs'] } = {}) {
  return docker(
    'run', '-d', '--network', 'host', '--name', `deploy-${RUN}-${version}-${port}-${Math.random().toString(36).slice(2, 6)}`,
    '-e', `PORT=${port}`, '-e', `VERSION=${version}`, '-e', `ON_SIGTERM=${onSigterm}`,
    '-v', `${dir}:/app:ro`, '-w', '/app', IMAGE, ...command,
  );
}

/** Sends one GET request and returns the status, or the error code. */
function get(port, path = '/') {
  return new Promise((resolve) => {
    const request = http.get({ host: '127.0.0.1', port, path, agent }, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
      res.on('error', (error) => resolve({ status: error.code }));
    });
    request.on('error', (error) => resolve({ status: error.code }));
  });
}

/** Waits until the service itself says that it is ready, and the balancer had time to see it. */
async function untilReady(port) {
  while ((await get(port, '/ready')).status !== 200) await sleep(100);
  await sleep(1500);
}

/** Sends RATE requests a second, whether or not the earlier ones have finished. */
async function traffic() {
  const results = [];
  const total = RATE * SECONDS;
  const started = performance.now();
  for (let i = 0; i < total; i++) {
    const at = performance.now();
    results.push(get(3100).then((result) => ({ ...result, at: at - started, ms: performance.now() - at })));
    await sleep(Math.max(0, started + ((i + 1) * 1000) / RATE - performance.now()));
  }
  return Promise.all(results);
}

const viaNpm = { onSigterm: 'close', command: ['npm', 'start'] };
/** Each way gets the options of the service and the steps of the deployment. */
const ways = {
  'stop the old one, start the new one': [{ onSigterm: 'close' }, async (old, options) => {
    await stop(old);
    return start('v2', 3101, options);
  }],
  'start both at once, do not wait': [{ onSigterm: 'drain' }, async (old, options) => {
    const next = await start('v2', 3102, options);
    await stop(old);
    return next;
  }],
  'new first, started with npm start': [viaNpm, null],
  'new first, no SIGTERM handler': [{}, null],
  'new first, close at once': [{ onSigterm: 'close' }, null],
  'new first, not ready, wait, close': [{ onSigterm: 'drain' }, null],
};

/** The normal order: start the new version, wait until it is ready, stop the old one. */
async function newFirst(old, options) {
  const next = await start('v2', 3102, options);
  await untilReady(3102);
  await stop(old);
  return next;
}

const proxy = await docker('run', '-d', '--network', 'host', '-v', `${dir}haproxy.cfg:/usr/local/etc/haproxy/haproxy.cfg:ro`, 'haproxy:alpine');
const rows = [];
for (const [name, [options, deploy]] of Object.entries(ways)) {
  const old = await start('v1', 3101, options);
  await untilReady(3101);
  const running = traffic();
  await sleep(3000);
  const next = await (deploy ?? newFirst)(old, options);
  const results = await running;
  const failed = results.filter((result) => result.status !== 200);
  const kinds = Object.entries(Object.groupBy(failed, (result) => result.status)).map(([kind, list]) => `${kind}: ${list.length}`);
  const last = results.slice(-RATE).every((result) => result.body === 'v2');
  rows.push({
    way: name,
    requests: results.length,
    failed: failed.length,
    kinds: kinds.join(', '),
    'seconds with errors': new Set(failed.map((result) => Math.floor(result.at / 1000))).size,
    'stop took, s': stopSeconds.toFixed(1),
    'only v2 at the end': last,
    'old exit code': await docker('inspect', '-f', '{{.State.ExitCode}}', old),
  });
  console.log(JSON.stringify(rows.at(-1)));
  await docker('stop', '-t', '1', next);
  await sleep(1500);
}
await docker('stop', proxy);
agent.destroy();
console.table(rows);
