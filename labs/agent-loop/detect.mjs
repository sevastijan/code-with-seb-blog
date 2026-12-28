/**
 * Loop detectors. Each gets all steps so far and says whether the agent is stuck.
 * A step is { name, input, result, error }.
 */

/** Same input gives the same text, whatever the order of the fields. */
const stable = (value) =>
  Array.isArray(value) ? `[${value.map(stable)}]` : value && typeof value === 'object' ? `{${Object.keys(value).sort().map((k) => `${k}:${stable(value[k])}`)}}` : JSON.stringify(value);
const callOf = ({ name, input }) => `${name} ${stable(input)}`;
const callAndResult = (step) => `${callOf(step)} => ${step.result}`;
/** How many earlier steps, plus this one, look the same. */
const countLast = (steps, key) => steps.filter((step) => key(step) === key(steps.at(-1))).length;

/** The same call three times, whatever came back. */
export const sameCall = (steps) => steps.length > 0 && countLast(steps, callOf) >= 3;

/** The same call with the same result three times. */
export const sameCallAndResult = (steps) => steps.length > 0 && countLast(steps, callAndResult) >= 3;

/** Four steps in a row that brought no result the agent had not seen before. */
export function nothingNew(steps) {
  const seen = new Set();
  let idle = 0;
  for (const { name, result } of steps) {
    const key = `${name} ${result}`;
    idle = seen.has(key) ? idle + 1 : 0;
    seen.add(key);
  }
  return idle >= 4;
}

/** Four failed steps in a row. */
export const onlyErrors = (steps) => steps.length >= 4 && steps.slice(-4).every(({ error }) => error);

export const detectors = { sameCall, sameCallAndResult, nothingNew, onlyErrors };
