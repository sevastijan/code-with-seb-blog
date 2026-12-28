/** Time the same CPU task as cpu.py. */
const LIMIT = 200_000;

/** Count primes below the limit by trial division. */
const primes = (limit) => {
  let count = 0;
  for (let n = 2; n < limit; n++) {
    let prime = true;
    for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
    if (prime) count++;
  }
  return count;
};

let best = Infinity;
for (let run = 0; run < 3; run++) {
  const start = performance.now();
  primes(LIMIT);
  best = Math.min(best, performance.now() - start);
}
console.log(`node ${process.versions.node} one=${(best / 1000).toFixed(3)}s primes=${primes(LIMIT)}`);
