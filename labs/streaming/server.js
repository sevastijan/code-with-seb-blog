/** Streams 40 words, one every 50 ms, in the variants that the tests need. */
import express from "express"; import compression from "compression";
const sleep = ms => new Promise(r => setTimeout(r, ms)); export const app = express(); app.get("/zip", compression()); app.get("/zipflush", compression());
export const open = (res, extra = {}) => { res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", ...extra }); };
const words = async (res, n = 40, ms = 50) => { for (let i = 0; i < n && !res.destroyed; i++) { res.write(`id: ${i}\ndata: ${JSON.stringify({ text: `word${i} ` })}\n\n`); res.flush?.call(res.noflush ? null : res); await sleep(ms); } res.end(); };
app.get("/plain", (q, res) => { open(res); words(res); }); app.get("/nobuffer", (q, res) => { open(res, { "X-Accel-Buffering": "no" }); words(res); });
app.get("/zip", (q, res) => { open(res); const write = res.write.bind(res); (async () => { for (let i = 0; i < 40; i++) { write(`data: ${JSON.stringify({ text: `word${i} ` })}\n\n`); await sleep(50); } res.end(); })(); });
app.get("/zipflush", (q, res) => { open(res); (async () => { for (let i = 0; i < 40; i++) { res.write(`data: ${JSON.stringify({ text: `word${i} ` })}\n\n`); res.flush(); await sleep(50); } res.end(); })(); });
app.get("/notransform", compression(), (q, res) => { open(res, { "Cache-Control": "no-cache, no-transform" }); words(res); });
app.get("/quiet", async (q, res) => { open(res, { "X-Accel-Buffering": "no" }); res.write("data: start\n\n"); const beat = q.query.beat && setInterval(() => res.write(": ping\n\n"), Number(q.query.beat)); await sleep(8000); clearInterval(beat); res.end("data: finished\n\n"); });
if (process.argv[1].endsWith("server.js")) app.listen(4600, "0.0.0.0");
