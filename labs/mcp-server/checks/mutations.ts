/** Puts one mistake at a time into a copy of the server and shows which test file notices it. */
import { execFile } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const TESTS = ['contract', 'behaviour', 'auth', 'stdio'];
const MISTAKES: [name: string, file: string, from: string, to: string][] = [
  ['Tool renamed', 'server.ts', "'search_orders',\n", "'list_orders',\n"],
  ['New required argument', 'server.ts', 'cursor: z.string()', 'region: z.string(), cursor: z.string()'],
  ['Description rewritten', 'server.ts', 'Refunds a shipped order in full.', 'Handles refunds.'],
  ['Marked as harmless', 'server.ts', 'readOnlyHint: false, destructiveHint: true', 'readOnlyHint: true, destructiveHint: false'],
  ['All customers visible', 'server.ts', 'order.customer === customer', 'true'],
  ['Internal note in the answer', 'server.ts', 'createdAt }: Order) => ({', 'createdAt, internalNote }: Order) => ({ internalNote,'],
  ['Page skips one order', 'server.ts', '=== cursor) + 1', '=== cursor) + 2'],
  ['Open orders can be refunded', 'server.ts', "order.status === 'open'", 'false'],
  ['Refund without the write scope', 'server.ts', "requireScopes('orders:write')", "requireScopes('orders:read')"],
  ['Token audience not compared', 'auth.ts', 'expectedResource: resource,', ''],
  ['Issuer not checked', 'auth.ts', 'issuer: oauthMetadata.issuer,', ''],
  ['Text on stdout at start', 'stdio.ts', 'serveStdio(', "process.stdout.write('ready');\nserveStdio("],
];

/** Runs one test file in the copy. True means the tests passed. */
const passes = (cwd: string, name: string) =>
  new Promise<boolean>((done) => {
    execFile('node', ['--test', '--test-timeout=15000', `test/${name}.test.ts`], { cwd }, (error) => done(!error));
  });

console.log(`${'mistake'.padEnd(34)}${TESTS.map((name) => name.padEnd(11)).join('')}`);
for (const [name, file, from, to] of MISTAKES) {
  const copy = mkdtempSync(join(tmpdir(), 'mcp-'));
  for (const folder of ['src', 'test', 'checks']) cpSync(folder, join(copy, folder), { recursive: true });
  cpSync('package.json', join(copy, 'package.json'));
  symlinkSync(resolve('node_modules'), join(copy, 'node_modules'));
  const path = join(copy, 'src', file);
  const source = readFileSync(path, 'utf8');
  if (!source.includes(from)) throw new Error(`"${name}" no longer matches ${file}`);
  writeFileSync(path, source.replace(from, to));
  const results = await Promise.all(TESTS.map((test) => passes(copy, test)));
  console.log(`${name.padEnd(34)}${results.map((passed) => (passed ? '-' : 'caught').padEnd(11)).join('')}`);
  rmSync(copy, { recursive: true });
}
