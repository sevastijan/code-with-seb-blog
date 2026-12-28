/** An unhandled rejection stops a Node process. */
import { setTimeout as sleep } from 'node:timers/promises';

(async () => { throw new Error('background job failed'); })();
await sleep(200);
console.log('still running');
