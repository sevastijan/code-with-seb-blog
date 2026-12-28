/**
 * How much upkeep does a small AI application need, even if nobody adds a
 * feature? Reads the public npm registry and counts releases of typical
 * dependencies in the last two years.
 */
const PACKAGES = (process.argv[2] ?? 'ai,openai,@anthropic-ai/sdk,langchain,@langchain/core,@modelcontextprotocol/sdk,next,react,zod,prisma,express,pg').split(',');
const NOW = new Date(process.env.NOW ?? Date.now());
const FROM = new Date(NOW);
FROM.setFullYear(FROM.getFullYear() - 2);

/** Compare two versions such as 4.10.2 by their numbers. */
const newer = (a, b) => { const [x, y] = [a, b].map((v) => v.split('.').map(Number)); return x[0] - y[0] || x[1] - y[1] || x[2] - y[2]; };

const rows = [];
for (const name of PACKAGES) {
  const { time } = await (await fetch(`https://registry.npmjs.org/${name}`)).json();
  const stable = Object.entries(time).filter(([v]) => /^\d+\.\d+\.\d+$/.test(v)).map(([version, date]) => ({ version, date: new Date(date) })).filter((r) => r.date <= NOW);
  const highest = (list) => list.map((r) => r.version).sort(newer).at(-1);
  const recent = stable.filter((r) => r.date > FROM);
  // Only the year before counts: some packages have old releases with a wrong, higher number.
  const YEAR = 365 * 86400000;
  const before = highest(stable.filter((r) => r.date <= FROM && FROM - r.date < YEAR));
  const now = highest(stable);
  // Below 1.0.0 the second number marks breaking changes.
  const major = (v) => (v.startsWith('0.') ? v.split('.').slice(0, 2).join('.') : v.split('.')[0]);
  const majors = new Set(recent.map((r) => r.version).filter((v) => before && newer(v, before) > 0 && newer(v, now) <= 0).map(major));
  if (before) majors.delete(major(before));
  rows.push({ package: name, 'two years ago': before ?? '-', now, 'stable releases': recent.length, 'breaking versions': before ? majors.size : '-' });
}
console.table(rows);
