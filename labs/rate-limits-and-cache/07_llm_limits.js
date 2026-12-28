/** One simulated hour against a provider limit of 200,000 input tokens per minute. Virtual time, 20 runs. */
class Bucket {
  constructor(capacity, perMinute) { Object.assign(this, { capacity, rate: perMinute / 60, tokens: capacity, at: 0 }); }
  refill(now) { this.tokens = Math.min(this.capacity, this.tokens + (now - this.at) * this.rate); this.at = now; }
  take(cost, now) { this.refill(now); if (this.tokens < cost) return false; this.tokens -= cost; return true; }
  charge(cost, now) { this.refill(now); this.tokens = Math.min(this.capacity, this.tokens - cost); }
}
const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** 80% short chats (500 to 1,500 tokens), 20% long documents (10,000 to 30,000). Mean 4,800. */
const LIMIT = 200_000, MEAN = 4_800, size = r => Math.round(r() < .8 ? 500 + r() * 1000 : 10_000 + r() * 20_000);
const policies = {
  "no limiter": () => () => true,
  "requests only": () => { const b = new Bucket(LIMIT / MEAN, LIMIT / MEAN); return (_, now) => b.take(1, now); },
  "tokens, chars / 4 (30% low)": () => { const b = new Bucket(LIMIT, LIMIT); return (real, now) => b.take(real * .7, now); },
  "same estimate, corrected": () => { const b = new Bucket(LIMIT, LIMIT); return (real, now) => { const ok = b.take(real * .7, now); if (ok) b.charge(real * .3, now); return ok; }; },
  "tokens, exact": () => { const b = new Bucket(LIMIT, LIMIT); return (real, now) => b.take(real, now); },
};
for (const load of [.8, 1.2]) { console.log(`load ${load * 100}% of the limit`);
  for (const [name, make] of Object.entries(policies)) { const sum = { sent: 0, rejected: 0, held: 0, tokens: 0, small: [0, 0], large: [0, 0] };
    for (let seed = 1; seed <= 20; seed++) { const r = random(seed), provider = new Bucket(LIMIT, LIMIT), allow = make(); let now = 0;
      while (now < 3600) { now += -Math.log(1 - r()) * 60 / (LIMIT * load / MEAN); const real = size(r), kind = sum[real < 5000 ? "small" : "large"]; kind[1]++;
        if (!allow(real, now)) { sum.held++; continue; } sum.sent++; if (provider.take(real, now)) { sum.tokens += real; kind[0]++; } else sum.rejected++; } }
    console.log(`  ${name.padEnd(30)} 429s per hour ${(sum.rejected / 20).toFixed(0).padStart(4)}  held back ${(sum.held / 20).toFixed(0).padStart(4)}  limit used ${(sum.tokens / 20 / LIMIT / 60 * 100).toFixed(0)}%  served: small ${(sum.small[0] / sum.small[1] * 100).toFixed(0)}%, large ${(sum.large[0] / sum.large[1] * 100).toFixed(0)}%`); } }
/** One heavy customer (load 150%) next to nine light ones (4% each). */
console.log("fairness: share of requests that got through"); for (const shared of [true, false]) { const got = { heavy: [0, 0], light: [0, 0] };
  for (let seed = 1; seed <= 20; seed++) { const r = random(seed), all = new Bucket(LIMIT, LIMIT), own = Array.from({ length: 10 }, () => new Bucket(LIMIT * .5, LIMIT * .5)); let now = 0;
    while (now < 3600) { now += -Math.log(1 - r()) * 60 / (LIMIT * 1.86 / MEAN); const who = r() < 1.5 / 1.86 ? 0 : 1 + Math.floor(r() * 9), k = who ? "light" : "heavy", real = size(r); got[k][1]++;
      if ((shared || own[who].take(real, now)) && all.take(real, now)) got[k][0]++; } }
  console.log(`  ${shared ? "one shared bucket" : "own bucket, 50% each"}`.padEnd(26), Object.entries(got).map(([k, [a, b]]) => `${k} ${(a / b * 100).toFixed(0)}%`).join("  ")); }
