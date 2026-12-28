/** What opossum does by default. */
import CircuitBreaker from "opossum"; const sleep = ms => new Promise(f => setTimeout(f, ms));
const fail = status => Object.assign(new Error(String(status)), { status }); let mode = () => { throw fail(400); }, reached = 0;
const call = async () => { reached++; return mode(); }; const outcome = p => p.then(() => "ok", e => e.code ?? e.message);
let b = new CircuitBreaker(call); const { timeout, errorThresholdPercentage, resetTimeout, rollingCountTimeout, volumeThreshold } = b.options; console.log("defaults", { timeout, errorThresholdPercentage, resetTimeout, rollingCountTimeout, volumeThreshold });
console.log("one bad request (400), then a good one:", await outcome(b.fire())); mode = () => "fine"; console.log("  good request:", await outcome(b.fire()));
b = new CircuitBreaker(call, { errorFilter: e => e.status < 500 && e.status !== 429, volumeThreshold: 5, resetTimeout: 300 }); mode = () => { throw fail(400); }; for (let i = 0; i < 10; i++) await outcome(b.fire()); console.log("with errorFilter, after ten 400s:", b.opened ? "open" : "closed");
mode = () => { throw fail(500); }; for (let i = 0; i < 20; i++) await outcome(b.fire()); console.log("after 500s:", b.opened ? "open" : "closed"); await sleep(400); reached = 0; mode = () => sleep(50); const r = await Promise.all(Array.from({ length: 100 }, () => outcome(b.fire()))); console.log("half-open, 100 at once: reached the service", reached, "refused", r.filter(x => x === "EOPENBREAKER").length); process.exit();
