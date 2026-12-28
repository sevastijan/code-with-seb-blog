/** Promise.race reports a timeout, and the work goes on. */
import { setTimeout as sleep } from 'node:timers/promises';

const work = async () => { await sleep(500); console.log('  work finished anyway'); };
const timeout = async (ms) => { await sleep(ms); throw new Error('timeout'); };

console.log('Promise.race');
await Promise.race([work(), timeout(200)]).catch((error) => console.log(`  ${error.message}`));
await sleep(500);
