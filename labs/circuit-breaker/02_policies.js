/** False alarms and detection time of trip rules. Virtual time, random independent errors. */
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const consecutive = n => () => { let k = 0; return ok => (k = ok ? 0 : k + 1) >= n; };
const rate = (windowS, min, share) => () => { const w = []; let bad = 0; return (ok, t) => { w.push([t, ok]); if (!ok) bad++; while (w[0][0] <= t - windowS) if (!w.shift()[1]) bad--; return w.length >= min && bad / w.length >= share; }; };
const rules = { "3 in a row": consecutive(3), "5 in a row": consecutive(5), "50% of 10 s, min 1": rate(10, 1, .5), "50% of 10 s, min 5": rate(10, 5, .5), "50% of 10 s, min 20": rate(10, 20, .5), "50% of 60 s, min 5": rate(60, 5, .5) };
for (const [label, perS] of [["10 requests per second", 10], ["1 request per 10 seconds", .1]]) { console.log(label);
  for (const [name, make] of Object.entries(rules)) { const row = [];
    for (const base of [.01, .05]) { const r = random(7), days = perS > 1 ? 3 : 100; let trips = 0, trip = make(), t = 0; while (t < 86400 * days) { t += -Math.log(1 - r()) / perS; if (trip(r() >= base, t)) { trips++; trip = make(); } } row.push(`${base * 100}% errors: ${(trips / days).toFixed(1)} false trips a day`); }
    const times = []; for (let s = 1; s <= 300; s++) { const r = random(s), trip = make(); let t = -120, at = null; while (t < 600) { t += -Math.log(1 - r()) / perS; if (trip(t < 0 ? r() >= .01 : false, t) && t >= 0) { at = t; break; } } times.push(at ?? Infinity); }
    times.sort((a, b) => a - b); const m = times[150]; console.log(`  ${name.padEnd(20)} ${row.join("   ")}   full outage found after ${m === Infinity ? "never" : m.toFixed(1) + " s"}`); } }
