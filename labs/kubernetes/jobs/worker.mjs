/** Takes jobs from a Redis list; each job waits for a slow model. MODE=naive or safe. */
import { createClient } from 'redis';
import { setTimeout as sleep } from 'node:timers/promises';

const redis = await createClient({ url: process.env.REDIS }).connect();
const safe = process.env.MODE === 'safe';
let stopping = false;
if (safe) process.on('SIGTERM', () => { stopping = true; });

while (!stopping) {
  const job = await redis.blPop('jobs', 1);
  if (!job) continue;
  await redis.incr('started');
  await sleep(Number(process.env.JOB_MS ?? 10_000)); // waiting for the model costs no CPU
  await redis.incr('finished');
}
await redis.quit();
