/** Find real differences between two versions when some fields change on every call. */
let seed = 7;
/** Seeded random number, so that every run prints the same result. */
const random = () => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };

/** The current version. */
const current = (order) => ({
  id: `req-${Math.floor(random() * 1e9)}`,
  at: Date.now() + random(),
  total: Math.round(order.price * order.quantity * 0.9 * 100) / 100,
  tags: random() < 0.5 ? ['new', 'sale'] : ['sale', 'new'],
  shipping: order.quantity > 5 ? 'pallet' : 'parcel',
});
/** The candidate cuts off cents instead of rounding them, and changes the limit for pallets. */
const candidate = (order) => ({
  ...current(order),
  total: Math.floor(order.price * order.quantity * 0.9 * 100) / 100,
  shipping: order.quantity >= 5 ? 'pallet' : 'parcel',
});

/** Count, per field, how often two answers differ. */
const differences = (pairs) => {
  const counts = {};
  for (const [a, b] of pairs) {
    for (const key of Object.keys(a)) counts[key] = (counts[key] ?? 0) + (JSON.stringify(a[key]) !== JSON.stringify(b[key]) ? 1 : 0);
  }
  return counts;
};

const orders = Array.from({ length: 2000 }, () => ({ price: Math.round(random() * 5000) / 100, quantity: 1 + Math.floor(random() * 20) }));
const same = differences(orders.map((order) => [current(order), current(order)]));
const changed = differences(orders.map((order) => [current(order), candidate(order)]));
const naive = orders.filter((order) => JSON.stringify(current(order)) !== JSON.stringify(candidate(order))).length;
console.log(`whole answers that differ: ${naive / 20}%`);
console.log('field     current vs current  current vs candidate');
for (const key of Object.keys(same)) console.log(key.padEnd(10), `${same[key] / 20}%`.padEnd(19), `${changed[key] / 20}%`);
