/** 1,000 clients are refused at the same moment. The service accepts 100 calls per second and refuses the rest. Virtual time. */
import { random } from "./random.js";
const BASE = 1, CAP = 20, exp = n => Math.min(CAP, BASE * 2 ** n);
const waits = { "fixed, 1 s": () => 1, "exponential, no jitter": n => exp(n), "equal jitter": (n, r) => exp(n) / 2 + r() * exp(n) / 2, "full jitter": (n, r) => r() * exp(n), "decorrelated jitter": (n, r, prev) => Math.min(CAP, BASE + r() * (prev * 3 - BASE)) };
for (const [name, wait] of Object.entries(waits)) { const sums = [0, 0, 0, 0]; let never = 0;
  for (let seed = 1; seed <= 20; seed++) { const r = random(seed), events = Array.from({ length: 1000 }, () => ({ at: r() * .05, n: 0, prev: BASE })), perSlot = new Map(), done = []; let calls = 0;
    while (events.length) { events.sort((a, b) => b.at - a.at); const batch = []; const slot = Math.floor(events.at(-1).at * 10); while (events.length && Math.floor(events.at(-1).at * 10) === slot) batch.push(events.pop());
      for (const e of batch) { if (e.at > 600) { never++; continue; } calls++; const used = perSlot.get(slot) ?? 0; perSlot.set(slot, used + 1); if (used < 10) { done.push(e.at); continue; } const w = wait(e.n, r, e.prev); events.push({ at: e.at + w + r() * .05, n: e.n + 1, prev: w }); } }
    done.sort((a, b) => a - b); const later = [...perSlot].filter(([s]) => s >= 5).map(([, c]) => c); [calls, done[499], done[989], Math.max(...later)].forEach((v, i) => sums[i] += v / 20); }
  console.log(`${name.padEnd(24)} calls ${sums[0].toFixed(0).padStart(6)}  half done ${sums[1].toFixed(1).padStart(6)} s  99% done ${sums[2].toFixed(1).padStart(6)} s  busiest later 100 ms: ${sums[3].toFixed(0)} calls${never ? `  gave up ${never / 20}` : ""}`); }
