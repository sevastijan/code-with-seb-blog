/**
 * What does one small function cost the consumer? Compares a copy, a shared
 * package with everything in one index file, and separate entry points.
 */
import { execFileSync } from 'node:child_process';
import { createServer, get } from 'node:http';
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { build } from 'esbuild';

const ROOT = new URL('../.work/', import.meta.url).pathname;
const MONEY = "export const money = (v) => (v / 100).toFixed(2) + ' PLN';\n";
const FILES = {
  'money.js': MONEY,
  'dates.js': "import { formatDistance } from 'date-fns'; export const ago = (d) => formatDistance(d, new Date());\n",
  'schema.js': "import { z } from 'zod'; export const customer = z.object({ email: z.email(), name: z.string().min(1) });\n",
  'lists.js': "import _ from 'lodash'; export const byKey = (list, key) => _.groupBy(list, key);\n",
  'index.js': "export * from './money.js'; export * from './dates.js'; export * from './schema.js'; export * from './lists.js';\n",
};

/** Create an app with the shared package installed. Returns the entry file. */
function app(name, entry, manifest) {
  const dir = join(ROOT, name);
  const lib = join(dir, 'node_modules/shared');
  mkdirSync(lib, { recursive: true });
  for (const [file, code] of Object.entries(FILES)) writeFileSync(join(lib, file), code);
  writeFileSync(join(lib, 'package.json'), JSON.stringify({ name: 'shared', type: 'module', exports: { '.': './index.js', './money': './money.js' }, ...manifest }));
  writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
  writeFileSync(join(dir, 'app.js'), entry);
  return join(dir, 'app.js');
}

/** Size of the browser bundle in kilobytes. */
async function size(entry) {
  const result = await build({ entryPoints: [entry], bundle: true, minify: true, format: 'esm', write: false, nodePaths: [new URL('../node_modules', import.meta.url).pathname] });
  return (result.outputFiles[0].contents.length / 1024).toFixed(1);
}

/** Median start time of a Node process that runs the file, in milliseconds. */
function start(entry) {
  const times = Array.from({ length: 15 }, () => {
    const begin = performance.now();
    execFileSync(process.execPath, [entry]);
    return performance.now() - begin;
  }).sort((a, b) => a - b);
  return Math.round(times[7]);
}

const use = 'console.log(money(1999));';
const variants = {
  'copy of the function': app('copy', `${MONEY.replace('export ', '')}${use}`),
  'shared, one index file': app('index', `import { money } from 'shared'; ${use}`),
  'shared, index and sideEffects: false': app('pure', `import { money } from 'shared'; ${use}`, { sideEffects: false }),
  'shared, own entry point': app('entry', `import { money } from 'shared/money'; ${use}`),
};
const rows = {};
for (const [name, entry] of Object.entries(variants)) rows[name] = { 'bundle kB': await size(entry), 'Node start ms': start(entry) };
console.table(rows);

// The same function behind a service on the same machine.
const money = (v) => `${(v / 100).toFixed(2)} PLN`;
const server = createServer((req, res) => res.end(money(Number(req.url.slice(1))))).listen(3901, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
let begin = performance.now();
for (let i = 0; i < 1e6; i += 1) money(i);
console.log(`local call: ${((performance.now() - begin) / 1e6 * 1e6).toFixed(0)} ns`);
const { Agent } = await import('node:http');
const agent = new Agent({ keepAlive: true });
begin = performance.now();
for (let i = 0; i < 2000; i += 1) await new Promise((resolve) => get({ port: 3901, host: '127.0.0.1', path: `/${i}`, agent }, (res) => res.resume().on('end', resolve)));
console.log(`HTTP call on the same machine: ${((performance.now() - begin) / 2000 * 1000).toFixed(0)} microseconds`);
agent.destroy();
server.close();
rmSync(ROOT, { recursive: true, force: true });
