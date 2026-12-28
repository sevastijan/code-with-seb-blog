/**
 * Limits for one run of an agent.
 * Prices are in dollars per million tokens. The defaults are the list prices of Claude Sonnet 5.6
 * from 2026-12-28, without a prompt cache.
 */
export const SONNET = { input: 2, output: 10 };

export const costOf = ({ input, output }, price = SONNET) => (input * price.input + output * price.output) / 1e6;

/** A rough count, good enough to plan the next call: four characters are about one token. */
export const roughTokens = (value) => Math.ceil(JSON.stringify(value).length / 4);

/**
 * Builds a guard for the loop. It is asked before every model call.
 * `reserve` keeps back the price of the next call and of the last answer that ends a stopped run.
 * It holds only if one round of tool results stays under `maxResult` tokens, so cut long results.
 */
export function createGuard({ maxCalls = Infinity, maxDollars = Infinity, maxSeconds = Infinity, maxOutput = 700, maxResult = 2_000, reserve = true, price = SONNET, now = Date.now }) {
  const started = now();
  return (usage, messages) => {
    if (usage.calls >= maxCalls) return 'step limit';
    if ((now() - started) / 1000 >= maxSeconds) return 'time limit';
    if (!reserve) return costOf(usage, price) >= maxDollars ? 'budget' : undefined;
    const nextInput = Math.max(usage.lastInput, roughTokens(messages));
    const nextTwo = costOf({ input: nextInput * 2 + maxOutput + maxResult, output: maxOutput * 2 }, price);
    return costOf(usage, price) + nextTwo >= maxDollars ? 'budget' : undefined;
  };
}

/** Gives a tool a deadline. The work may still finish later, so the model is told that the outcome is unknown. */
export function withTimeout(tool, ms) {
  const run = async (input) => {
    let timer;
    const late = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`No answer after ${ms} ms. It is not known whether the action happened.`)), ms);
    });
    try {
      return await Promise.race([tool.run(input), late]);
    } finally {
      clearTimeout(timer);
    }
  };
  return { ...tool, run };
}
