/**
 * From a list of tasks to a range of days. Each task has a low, likely and high
 * estimate, and may hide a surprise. The project and its numbers are made up.
 */
const TASKS = [
  { name: 'Login and roles', low: 3, likely: 4, high: 7 },
  { name: 'Import from the old system', low: 4, likely: 8, high: 25, surprise: 0.3 },
  { name: 'Search and list', low: 3, likely: 5, high: 8 },
  { name: 'Order form', low: 5, likely: 7, high: 12 },
  { name: 'Connection to the accounting system', low: 3, likely: 6, high: 20, surprise: 0.3 },
  { name: 'Reports', low: 4, likely: 6, high: 10 },
  { name: 'E-mails', low: 1, likely: 2, high: 4 },
  { name: 'Release and training', low: 3, likely: 4, high: 8 },
];
const RUNS = 200_000;

let state = 17;
const random = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };

/** Draw a number of days from a triangular distribution. A surprise doubles it. */
function draw({ low, likely, high, surprise = 0 }) {
  const u = random();
  const split = (likely - low) / (high - low);
  const days = u < split ? low + Math.sqrt(u * (high - low) * (likely - low)) : high - Math.sqrt((1 - u) * (high - low) * (high - likely));
  return random() < surprise ? days * 2 : days;
}

/** Simulate the whole project and return percentiles in days. */
function simulate(tasks, extra = 0) {
  const totals = Array.from({ length: RUNS }, () => tasks.reduce((sum, t) => sum + draw(t), extra)).sort((a, b) => a - b);
  const at = (p) => Math.round(totals[Math.floor(RUNS * p)]);
  const plan = TASKS.reduce((sum, t) => sum + t.likely, 0);
  return { 'half of the runs': at(0.5), '80% of the runs': at(0.8), '95% of the runs': at(0.95), 'done within the plan': `${((totals.filter((d) => d <= plan).length / RUNS) * 100).toFixed(1)}%` };
}

const without = (...names) => TASKS.filter((t) => !names.includes(t.name));
const known = (name, days, spread) => TASKS.map((t) => (t.name === name ? { name, low: days - spread, likely: days, high: days + spread } : t));
console.log(`sum of the likely values: ${TASKS.reduce((s, t) => s + t.likely, 0)} days, sum of the high values: ${TASKS.reduce((s, t) => s + t.high, 0)} days`);
console.table({
  'full scope': simulate(TASKS),
  'without reports (6 likely days)': simulate(without('Reports')),
  'without the accounting connection (6 likely days)': simulate(without('Connection to the accounting system')),
  '2 days of testing the import first': simulate(known('Import from the old system', 10, 3), 2),
  '2 days each for import and accounting': simulate(known('Import from the old system', 10, 3).map((t) => (t.name.startsWith('Connection') ? { name: t.name, low: 6, likely: 8, high: 10 } : t)), 4),
});
