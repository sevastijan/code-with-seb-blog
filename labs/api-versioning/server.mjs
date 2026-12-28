/** Writes the specs to disk and serves every changed response under its own prefix. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { baseBody, baseSpec, changes } from './changes.mjs';

mkdirSync('specs', { recursive: true });
writeFileSync('specs/base.json', JSON.stringify(baseSpec, null, 2));
for (const { id, spec } of changes) writeFileSync(`specs/${id}.json`, JSON.stringify(spec, null, 2));

const bodies = Object.fromEntries([['base', baseBody], ...changes.filter((c) => c.response).map((c) => [c.id, c.response])]);
writeFileSync('specs/cases.txt', Object.keys(bodies).join('\n'));

if (process.argv[2] !== '--specs-only') {
  createServer((request, response) => {
    const body = bodies[request.url.split('/')[1]];
    response.writeHead(body ? 200 : 404, { 'content-type': 'application/json' });
    response.end(JSON.stringify(body ?? {}));
  }).listen(4010, '127.0.0.1');
}
