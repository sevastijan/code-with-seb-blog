/** Runs the detectors on recorded runs. Says at which tool call each one would have spoken, or "-" if never. */
import { readFileSync } from 'node:fs';
import { detectors } from './detect.mjs';

/** The number of the first step at which the detector fires, or null. */
export const firesAt = (steps, detect) => {
  const at = steps.findIndex((_, i) => detect(steps.slice(0, i + 1)));
  return at === -1 ? null : at + 1;
};

const file = process.argv[2] ?? new URL('results/stuck.jsonl', import.meta.url);
const runs = readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
for (const { name, status, steps } of runs) {
  const fired = Object.entries(detectors).map(([key, detect]) => `${key} ${firesAt(steps, detect) ?? '-'}`);
  console.log(`${name} | ${status} after ${steps.length} tool calls | ${fired.join(' | ')}`);
}
