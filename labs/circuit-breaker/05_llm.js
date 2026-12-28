/** Language model calls are slow, so failures arrive late. Virtual time, 10 calls per second, rule: 50% of the last 60 s, at least 10. */
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function detect(r, { perS, deadline, windowS = 60, min = 10, normal }) {
  const events = []; for (let t = -300; t < 900; ) { t += -Math.log(1 - r()) / perS; events.push(t < 0 ? { at: t + normal(r), ok: true } : { at: t + deadline, ok: false }); }
  events.sort((a, b) => a.at - b.at); const w = []; let bad = 0;
  for (const e of events) { w.push(e); if (!e.ok) bad++; while (w[0].at <= e.at - windowS) if (!w.shift().ok) bad--; if (e.at >= 0 && w.length >= min && bad / w.length >= .5) return e.at; } return Infinity;
}
const median = f => Array.from({ length: 200 }, (_, i) => f(random(i + 1))).sort((a, b) => a - b)[100];
const whole = r => 5 + r() * 35, first = r => .5 + r() * 2;
for (const [name, deadline, normal, windowS] of [["whole answer, 120 s limit", 120, whole, 60], ["whole answer, 60 s limit", 60, whole, 60], ["first token, 10 s limit", 10, first, 60], ["first token, 10 s limit, 20 s window", 10, first, 20]]) { const t = median(r => detect(r, { perS: 10, deadline, normal, windowS })); console.log(`${name.padEnd(38)} opens after ${t.toFixed(0)} s, about ${Math.round(t * 10)} calls sent into the outage`); }
console.log("the same traffic spread over servers, first token, 20 s window"); for (const n of [1, 10, 50]) { const t = median(r => detect(r, { perS: 10 / n, deadline: 10, normal: first, windowS: 20 })); console.log(`  ${n} servers: a server opens after ${t === Infinity ? "never" : t.toFixed(0) + " s"} (median)`); }
