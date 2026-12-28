/** Checks for the limiter in the articles: a cost, a correction, and a request larger than the bucket. */
import { createClient } from "redis"; import { TOKEN_BUCKET } from "./limiters.js";
const r = await createClient({ url: "redis://127.0.0.1:6399" }).connect();
const take = (key, capacity, perMinute, cost, mode = "") => r.eval(TOKEN_BUCKET, { keys: [key], arguments: [capacity, perMinute / 60, cost, mode].map(String) });
await r.del("t"); console.log("take 700 of 1000", await take("t", 1000, 60, 700)); console.log("take 500", await take("t", 1000, 60, 500)); console.log("give back 400", await take("t", 1000, 60, -400)); console.log("take 500", await take("t", 1000, 60, 500));
console.log("force 900", await take("t", 1000, 60, 900, "force")); console.log("take 1", await take("t", 1000, 60, 1)); console.log("ttl", await r.pTTL("t"));
console.log("take 1500 of 1000", await take("t", 1000, 60, 1500)); await r.close();
