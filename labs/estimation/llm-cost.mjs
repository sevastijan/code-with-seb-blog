/**
 * Cost model for a chat assistant and an agent. No model is called: the script
 * only counts tokens that a provider would bill, with public prices.
 */

/** USD per million tokens, read from https://openrouter.ai/api/v1/models on 2026-12-28. */
const PRICE = {
  'claude-sonnet-5.6': { input: 2, read: 0.1, write: 2.5, output: 10 },
  'claude-haiku-5.5': { input: 0.1, read: 0.01, write: 0.125, output: 0.5 },
  'gemini-4-hydrogen': { input: 1.5, read: 0.075, write: 1.5, output: 7.5 },
};

/** Assumptions about one conversation, in tokens. */
const CHAT = { system: 1500, question: 60, context: 2000, answer: 300 };

/**
 * Cost of one conversation. Every turn sends the whole history again.
 * With a cache, the part that was already sent is read at the lower price.
 */
function chat(turns, { system, question, context, answer }, price, cache) {
  let history = 0; // tokens of the previous request plus its answer
  let input = 0;
  let output = 0;
  let usd = 0;
  for (let turn = 0; turn < turns; turn += 1) {
    const fresh = (turn === 0 ? system : 0) + question + context;
    input += history + fresh;
    output += answer;
    usd += cache ? history * price.read + fresh * price.write : (history + fresh) * price.input;
    usd += answer * price.output;
    history += fresh + answer;
  }
  return { input, output, usd: usd / 1e6 };
}

const sonnet = PRICE['claude-sonnet-5.6'];
const usd = (n) => n.toFixed(n < 0.1 ? 4 : 2);

console.log('One conversation, claude-sonnet-5.6');
console.table([1, 2, 5, 10, 20, 40].map((turns) => {
  const plain = chat(turns, CHAT, sonnet, false);
  return { turns, 'input tokens': plain.input, 'no cache': usd(plain.usd), cache: usd(chat(turns, CHAT, sonnet, true).usd), 'simple guess (turns x first turn)': usd(turns * chat(1, CHAT, sonnet, false).usd) };
}));

console.log('One agent run: 3,000 tokens of instructions and tools, 1,500 tokens of tool result and 150 of output per step');
const AGENT = { system: 3000, question: 0, context: 1500, answer: 150 };
console.table([5, 10, 20, 40].map((steps) => ({ steps, 'input tokens': chat(steps, AGENT, sonnet, false).input, 'no cache': usd(chat(steps, AGENT, sonnet, false).usd), cache: usd(chat(steps, AGENT, sonnet, true).usd) })));

/** Conversation lengths: most are short and a few are very long (geometric, mean 5, plus 3% long ones). */
function lengths(count) {
  let state = 7;
  const next = () => { state = (state * 48271) % 2147483647; return state / 2147483647; };
  return Array.from({ length: count }, () => (next() < 0.03 ? 40 : 1 + Math.floor(Math.log(1 - next()) / Math.log(1 - 1 / 3.9))));
}
const all = lengths(100000);
const mean = all.reduce((a, b) => a + b, 0) / all.length;
const costs = all.map((n) => chat(n, CHAT, sonnet, false).usd).sort((a, b) => b - a);
const total = costs.reduce((a, b) => a + b, 0);
const low = chat(Math.floor(mean), CHAT, sonnet, false).usd;
const high = chat(Math.floor(mean) + 1, CHAT, sonnet, false).usd;
const atMean = low + (high - low) * (mean % 1);
console.log(`100,000 conversations, average ${mean.toFixed(2)} turns, median ${[...all].sort((a, b) => a - b)[50000]}`);
console.log(`cost of the average conversation length: ${usd(atMean)}  real average cost: ${usd(total / all.length)}  factor ${(total / all.length / atMean).toFixed(2)}`);
console.log(`the most expensive 3% of conversations cause ${((costs.slice(0, 3000).reduce((a, b) => a + b, 0) / total) * 100).toFixed(0)}% of the cost`);

console.log('10,000 conversations of 5 turns: what changes when one assumption is twice as large?');
const base = chat(5, CHAT, sonnet, false).usd * 10000;
const variants = {
  'twice the conversations': base * 2,
  'twice the turns': chat(10, CHAT, sonnet, false).usd * 10000,
  'twice the documents per question': chat(5, { ...CHAT, context: 4000 }, sonnet, false).usd * 10000,
  'twice the answer length': chat(5, { ...CHAT, answer: 600 }, sonnet, false).usd * 10000,
  'twice the instructions': chat(5, { ...CHAT, system: 3000 }, sonnet, false).usd * 10000,
  'twice the question length': chat(5, { ...CHAT, question: 120 }, sonnet, false).usd * 10000,
};
console.table({ base: { usd: Math.round(base), change: '' }, ...Object.fromEntries(Object.entries(variants).map(([k, v]) => [k, { usd: Math.round(v), change: `+${Math.round((v / base - 1) * 100)}%` }])) });
const keepOnlyAnswers = (() => { // documents of earlier turns are removed from the history
  let sum = 0;
  for (let t = 0; t < 5; t += 1) sum += (CHAT.system + t * (CHAT.question + CHAT.answer) + CHAT.question + CHAT.context) * sonnet.input + CHAT.answer * sonnet.output;
  return (sum / 1e6) * 10000;
})();
console.log('Ways to pay less, same 10,000 conversations');
console.table({
  base: Math.round(base), 'prompt cache': Math.round(chat(5, CHAT, sonnet, true).usd * 10000), 'drop old documents from the history': Math.round(keepOnlyAnswers),
  ...Object.fromEntries(Object.entries(PRICE).slice(1).map(([name, p]) => [name, Math.round(chat(5, CHAT, p, false).usd * 10000)])),
});
