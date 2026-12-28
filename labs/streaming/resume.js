import { setTimeout as sleep } from 'node:timers/promises';

const LIFETIME = 3600;

/** Writes an answer into a Redis stream. It runs on its own and does not know who is reading. */
export async function generate(redis, id, tokens) {
  const key = `answer:${id}`;
  await redis.xAdd(key, '*', { type: 'start' });
  await redis.expire(key, LIFETIME);
  try {
    for await (const text of tokens) await redis.xAdd(key, '*', { type: 'text', text });
    await redis.xAdd(key, '*', { type: 'done' });
  } catch (error) {
    console.error(`Answer ${id} failed`, error.message);
    await redis.xAdd(key, '*', { type: 'failed' });
  }
}

/** Sends everything after `lastId`, and then whatever is added, until the answer ends. */
export async function follow(redis, id, lastId, res, { patience = 60_000 } = {}) {
  const key = `answer:${id}`;
  let from = /^\d+-\d+$/.test(lastId ?? '') ? lastId : '0-0';
  let lastNews = Date.now();
  let lastPing = Date.now();
  while (!res.destroyed) {
    const entries = await redis.xRange(key, `(${from}`, '+', { COUNT: 200 });
    for (const { id: entry, message } of entries) {
      res.write(`id: ${entry}\nevent: ${message.type}\ndata: ${JSON.stringify(message.text ?? '')}\n\n`);
      from = entry;
      if (message.type === 'done' || message.type === 'failed') return res.end();
    }
    if (entries.length) lastNews = Date.now();
    if (Date.now() - lastNews > patience) return res.end('event: failed\ndata: ""\n\n');
    if (Date.now() - lastPing > 15_000) {
      res.write(': ping\n\n');
      lastPing = Date.now();
    }
    await sleep(50);
  }
}
