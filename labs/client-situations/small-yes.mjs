/**
 * What many small favours add up to. All numbers are assumptions, change them at the top.
 */
const PROJECT = { days: 60, weeks: 12, dayRate: 600 };
const REQUESTS_PER_WEEK = 2;
/** Days for one request that sounds like "half a day". */
const REQUEST = { build: 0.5, test: 0.2, reviewAndRelease: 0.15, talk: 0.15 };
const PER_YEAR_UPKEEP = 0.1; // share of the build effort, every year after launch

const full = Object.values(REQUEST).reduce((a, b) => a + b, 0);
const rows = [];
for (const week of [1, 2, 4, 6, 8, 10, 12]) {
  const count = week * REQUESTS_PER_WEEK;
  rows.push({
    week, requests: count, 'days heard': count * REQUEST.build, 'days real': +(count * full).toFixed(1),
    'share of project %': +(100 * count * full / PROJECT.days).toFixed(0), usd: Math.round(count * full * PROJECT.dayRate),
  });
}
console.log(`One request: ${full} days, ${(100 * full / PROJECT.days).toFixed(1)}% of the project`);
console.table(rows);

const total = PROJECT.weeks * REQUESTS_PER_WEEK * full;
console.log(`Upkeep of all requests: ${(total * PER_YEAR_UPKEEP).toFixed(1)} days a year`);

console.log('Week in which a change budget is used up:');
for (const share of [0.05, 0.1, 0.15, 0.2]) {
  console.log(`  ${share * 100}% (${(share * PROJECT.days).toFixed(0)} days): week ${Math.ceil(share * PROJECT.days / full / REQUESTS_PER_WEEK)}`);
}
