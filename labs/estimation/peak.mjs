/**
 * How far is the busiest second from the average? One million requests a day,
 * spread by a daily curve, with random arrivals.
 */
const PER_DAY = Number(process.argv[2] ?? 1_000_000);

/** Share of the daily traffic by hour for an office product (made-up curve, sums to 1). */
const office = [0, 0, 0, 0, 0, 0.01, 0.03, 0.07, 0.12, 0.13, 0.12, 0.10, 0.08, 0.10, 0.10, 0.07, 0.03, 0.02, 0.01, 0.01, 0, 0, 0, 0];
const flat = Array(24).fill(1 / 24);

/** Draw a Poisson number, with a normal approximation for large means. */
function poisson(mean) {
  if (mean > 50) return Math.max(0, Math.round(mean + Math.sqrt(mean) * Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random())));
  const limit = Math.exp(-mean);
  let n = 0;
  for (let p = Math.random(); p > limit; p *= Math.random()) n += 1;
  return n;
}

/** Return the average, the busiest hour and the busiest second of a day. */
function day(curve, perDay) {
  let busiest = 0;
  for (const share of curve) {
    const mean = (perDay * share) / 3600;
    for (let s = 0; s < 3600; s += 1) busiest = Math.max(busiest, poisson(mean));
  }
  return { perDay, average: (perDay / 86400).toFixed(1), 'busiest hour': ((perDay * Math.max(...curve)) / 3600).toFixed(1), 'busiest second': busiest };
}

console.table([['even', flat], ['office', office]].flatMap(([name, curve]) => [PER_DAY / 100, PER_DAY / 10, PER_DAY, PER_DAY * 10].map((n) => ({ curve: name, ...day(curve, n) }))));
