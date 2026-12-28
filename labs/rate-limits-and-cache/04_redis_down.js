/** What a request sees when Redis stops answering. */
import { createClient } from "redis"; import { execSync } from "node:child_process"; import { TOKEN_BUCKET } from "./limiters.js";
const docker = c => execSync(`docker ${c} cws-limits`, { stdio: "ignore" });
const make = o => { const c = createClient({ url: "redis://127.0.0.1:6399", ...o }); c.on("error", () => {}); return c.connect(); };
const take = c => c.eval(TOKEN_BUCKET, { keys: ["d"], arguments: ["100", "1", "1"] });
const time = async p => { const s = performance.now(); const r = await Promise.race([p.then(() => "answered", e => e.constructor.name + ": " + e.message), new Promise(f => setTimeout(f, 5000, "still waiting"))]); return `${r} after ${Math.round(performance.now() - s)} ms`; };
const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(no, ms, new Error("limiter timeout")))]);
const a = await make(), b = await make({ disableOfflineQueue: true });
docker("pause"); console.log("frozen, default     ", await time(take(a))); console.log("frozen, 50 ms limit ", await time(withTimeout(take(b), 50))); docker("unpause");
await new Promise(f => setTimeout(f, 500)); docker("stop -t 1"); await new Promise(f => setTimeout(f, 300));
console.log("stopped, default    ", await time(take(a))); console.log("stopped, no queue   ", await time(take(b))); docker("start"); process.exit();
