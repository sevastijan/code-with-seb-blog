import { spawn } from 'node:child_process';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { sleep } from './lib.mjs';

const agent = new http.Agent({ keepAlive: true });

/** Sends one request and returns the status, or 0 when the server died. */
const send = (port, key, order) => new Promise((resolve) => {
  const request = http.get({ agent, port, host: '127.0.0.1', path: `/?key=${key}&order=${order}`, timeout: 3000 }, (response) => {
    response.resume().on('end', () => resolve(response.statusCode)).on('error', () => resolve(0));
  });
  request.on('timeout', () => request.destroy()).on('error', () => resolve(0));
});

/**
 * Sends requests to a server that is killed again and again. Every request is
 * repeated with the same key until it gets a 200 or the client gives up.
 */
export async function underFire({ kind, name, schema, port, kills, clients = 10, patience = 60, extraCopies = 0 }) {
  let stopping = false;
  let child;
  const file = fileURLToPath(new URL('./crash-server.mjs', import.meta.url));
  const start = () => { child = spawn('node', [file, kind, name, schema, String(port)], { stdio: 'inherit' }); };
  const killer = (async () => {
    start();
    for (let i = 0; i < kills; i++) {
      await sleep(350 + Math.random() * 250);
      child.kill('SIGKILL');
      start();
    }
    stopping = true;
  })();
  const accepted = [];
  let gaveUp = 0;
  let next = 0;
  await Promise.all(Array.from({ length: clients }, async () => {
    while (!stopping) {
      const id = next++;
      let status = 0;
      for (let attempt = 0; attempt < patience && status !== 200; attempt++) {
        if (attempt) await sleep(50);
        status = await send(port, `key-${id}`, `order-${id}`);
      }
      if (status === 200) accepted.push(id); else gaveUp++;
      if (status === 200 && Math.random() < extraCopies) await send(port, `key-${id}`, `order-${id}`);
    }
  }));
  await killer;
  child.kill('SIGKILL');
  return { sent: next, accepted, gaveUp };
}
