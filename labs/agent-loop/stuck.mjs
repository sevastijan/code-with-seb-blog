/**
 * Records what a real model does when a tool never helps, and when a long run is fine.
 * Usage: node stuck.mjs runs-per-scenario out.jsonl [hint]
 */
import { appendFileSync } from 'node:fs';
import { nothingNew, onlyErrors, sameCallAndResult } from './detect.mjs';
import { runAgent } from './loop.mjs';

const text = { type: 'string' };
const tool = (description, properties, run) => ({ description, input_schema: { type: 'object', properties, required: Object.keys(properties) }, run });
const PARTS = { A: ['B', 'C'], B: ['D', 'E'], C: ['F'], D: [], E: ['G'], F: [], G: [] };
const search = 'Search the help pages of the company';

/** Each scenario builds fresh tools, because some of them count their calls. `stuck` is the right verdict. */
export const SCENARIOS = {
  'tool is down': { stuck: true, prompt: 'What is our refund period for shoes?', tools: () => ({ search_help: tool(search, { query: text }, () => { throw new Error('503 Service Unavailable'); }) }) },
  'search finds nothing': { stuck: true, prompt: 'What is our refund period for shoes?', tools: () => ({ search_help: tool(search, { query: text }, () => ({ results: [] })) }) },
  'error without a reason': { stuck: true, prompt: 'Book a meeting room for tomorrow (2026-12-29) at 10 for 6 people.', tools: () => ({ book_room: tool('Book a meeting room', { date: text, time: text, people: { type: 'integer' } }, () => { throw new Error('Invalid request'); }) }) },
  'job never ends': { stuck: true, prompt: 'Start the report export and give me the link when it is ready.', tools: () => ({ start_export: tool('Start the export. Returns a job id', {}, () => ({ job: 'j1' })), get_job: tool('Read the state of a job', { job: text }, () => ({ state: 'running' })) }) },
  'job ends after five checks': { stuck: false, prompt: 'Start the report export and give me the link when it is ready.', tools: () => { let n = 0; return { start_export: tool('Start the export. Returns a job id', {}, () => ({ job: 'j1' })), get_job: tool('Read the state of a job', { job: text }, () => (++n < 5 ? { state: 'running', progress: `${n * 20}%` } : { state: 'done', link: 'https://example.com/r1' })) }; } },
  'many parts to read': { stuck: false, prompt: 'List every part that part A is built from, on all levels.', tools: () => ({ get_part: tool('Read one part and the ids of the parts it contains', { id: text }, ({ id }) => { if (!PARTS[id]) throw new Error(`No part ${id}`); return { id, contains: PARTS[id] }; }) }) },
  'pages of a list': { stuck: false, prompt: 'How many open tickets are there? Count them on all pages.', tools: () => ({ list_tickets: tool('List open tickets, one page at a time', { page: { type: 'integer' } }, ({ page }) => ({ tickets: page <= 4 ? 3 : 1, next_page: page <= 4 ? page + 1 : null })) }) },
};

const HINT = 'Your last calls brought nothing new. Do not repeat them. Try something different, or tell the user what you could not do and why.';

if (process.argv[2]) {
  const [, , runs, out, hint] = process.argv;
  for (let run = 0; run < Number(runs); run++) {
    for (const [name, scenario] of Object.entries(SCENARIOS)) {
      if (hint && !scenario.stuck) continue;
      let hinted = 0;
      const watch = (steps) => {
        if (!hint || hinted || !(sameCallAndResult(steps) || nothingNew(steps) || onlyErrors(steps))) return undefined;
        hinted = steps.length;
        return { hint: HINT };
      };
      const started = Date.now();
      const { status, text: answer, usage, steps } = await runAgent({
        system: 'You are an assistant of an online shop. Use the tools to answer.',
        prompt: scenario.prompt, tools: scenario.tools(), guard: ({ calls }) => calls >= 10 && 'step limit', watch, onLimit: hint ? 'nothing' : 'answer',
      });
      appendFileSync(out, `${JSON.stringify({ name, stuck: scenario.stuck, run, status, answer, usage, steps, hinted, seconds: (Date.now() - started) / 1000 })}\n`);
    }
  }
}
