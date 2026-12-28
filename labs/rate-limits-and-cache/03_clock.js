/** Two application servers share a bucket of 100 (refill 1 per second). The clock of one is 30 seconds ahead. */
import { createClient } from "redis"; import { CLIENT_CLOCK, TOKEN_BUCKET } from "./limiters.js";
const r = await createClient({ url: "redis://127.0.0.1:6399" }).connect();
for (const [name, script, skew] of [["client time, clocks equal", CLIENT_CLOCK, 0], ["client time, 30 s apart", CLIENT_CLOCK, 30], ["Redis time", TOKEN_BUCKET, 30]]) { let ok = 0; await r.del("c");
  for (let i = 0; i < 1000; i++) ok += (await r.eval(script, { keys: ["c"], arguments: ["100", "1", "1", "", String(Date.now() / 1000 + (i % 2) * skew)] }))[0];
  console.log(name.padEnd(28), `allowed ${ok} of 1000`); } await r.close();
