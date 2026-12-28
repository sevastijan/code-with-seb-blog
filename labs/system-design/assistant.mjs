/**
 * Numbers for the interview question "design a support assistant that answers
 * from our documentation". The inputs are assumptions, the script does the math.
 */
const IN = { users: 200_000, questionsPerUserAndMonth: 1.5, peakFactor: 8, secondsPerAnswer: 8, inputTokens: 4000, outputTokens: 350, documents: 20_000, chunksPerDocument: 12, dimensions: 1024 };
const PRICE = { input: 2, output: 10 }; // USD per million tokens, claude-sonnet-5.6 on OpenRouter, 2026-12-28

const perMonth = IN.users * IN.questionsPerUserAndMonth;
const average = perMonth / (30 * 86400);
const peak = average * IN.peakFactor;
const chunks = IN.documents * IN.chunksPerDocument;
console.table({
  'questions per month': perMonth,
  'average per second': average.toFixed(2),
  'peak per second': peak.toFixed(2),
  'answers open at the same time (Little)': (peak * IN.secondsPerAnswer).toFixed(1),
  'tokens per minute at peak': Math.round(peak * 60 * (IN.inputTokens + IN.outputTokens)),
  chunks,
  'vectors in GB (4 bytes per value)': ((chunks * IN.dimensions * 4) / 1e9).toFixed(2),
  'model cost per month in USD': Math.round((perMonth * (IN.inputTokens * PRICE.input + IN.outputTokens * PRICE.output)) / 1e6),
});

let state = 11;
const uniform = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
const normal = () => Math.sqrt(-2 * Math.log(uniform())) * Math.cos(2 * Math.PI * uniform());
/** Draw a duration from a log-normal distribution with this median and 95th percentile. */
const draw = ([median, p95]) => median * Math.exp((Math.log(p95 / median) / 1.645) * normal());
const at = (values, p) => Math.round(values.sort((a, b) => a - b)[Math.floor(values.length * p)]);

/** Milliseconds: median and 95th percentile of each step (assumed). */
const STEP = { 'input check': [250, 600], 'rewrite question': [500, 1200], embedding: [40, 120], search: [30, 90], rerank: [150, 400], 'first token': [600, 1800] };
const N = 200_000;
const run = (f) => { const v = Array.from({ length: N }, f); return { median: at(v, 0.5), p95: at(v, 0.95) }; };
const d = () => Object.fromEntries(Object.entries(STEP).map(([k, v]) => [k, draw(v)]));
console.log(`sum of the medians ${Object.values(STEP).reduce((a, s) => a + s[0], 0)} ms, sum of the p95 values ${Object.values(STEP).reduce((a, s) => a + s[1], 0)} ms`);
console.table({
  'one after the other': run(() => Object.values(d()).reduce((a, b) => a + b, 0)),
  'input check in parallel': run(() => { const s = d(); const main = s['rewrite question'] + s.embedding + s.search + s.rerank + s['first token']; return Math.max(main, s['input check']); }),
  'and rewrite only for follow-up questions (40%)': run(() => { const s = d(); const main = (uniform() < 0.4 ? s['rewrite question'] : 0) + s.embedding + s.search + s.rerank + s['first token']; return Math.max(main, s['input check']); }),
});
