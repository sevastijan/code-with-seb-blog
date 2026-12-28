import { setTimeout as sleep } from 'node:timers/promises';

/** Takes and runs jobs until the signal stops it. */
export async function work({ take, extend, complete, fail }, handlers, { lease = 30, signal }) {
  while (!signal.aborted) {
    const job = await take(lease);
    if (!job) {
      await sleep(1000);
      continue;
    }
    const renew = () => extend(job, lease).catch((error) => console.warn('Lease not renewed', error.message));
    const heartbeat = setInterval(renew, (lease * 1000) / 3);
    try {
      await handlers[job.kind](job.payload);
      await complete(job);
    } catch (error) {
      await fail(job, error);
    } finally {
      clearInterval(heartbeat);
    }
  }
}
