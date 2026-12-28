/** Counts the recorded runs. Usage: node report.mjs [file.jsonl ...] */
import { readFileSync, readdirSync } from 'node:fs';

const folder = new URL('results/', import.meta.url);
const files = process.argv.slice(2).length ? process.argv.slice(2) : readdirSync(folder).filter((name) => name.endsWith('.jsonl')).map((name) => new URL(name, folder));
const read = (file) => readFileSync(file, 'utf8').trim().split('\n').map((line) => JSON.parse(line));
const same = (a, b) => JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

/** right: the actions are exactly as expected. passed_on: not handled and nothing changed. wrong: the rest. */
export const verdict = ({ status, actions, expect }) => {
  if (status !== 'done' && !actions.length) return 'passed_on';
  return same(actions, expect) ? 'right' : 'wrong';
};

for (const file of files) {
  const rows = read(file);
  console.log(`\n${String(file).split('/').at(-1)}`);
  for (const unusual of [false, true]) {
    const group = rows.filter((row) => row.unusual === unusual);
    const count = (kind) => group.filter((row) => verdict(row) === kind).length;
    console.log(`${unusual ? 'unusual ' : 'ordinary'} | right ${count('right')} | passed on ${count('passed_on')} | wrong ${count('wrong')} | calls ${mean(group.map(({ calls }) => calls)).toFixed(1)} | tokens ${mean(group.map(({ tokens }) => tokens)).toFixed(0)} | seconds ${mean(group.map(({ seconds }) => seconds ?? 0)).toFixed(0)}`);
  }
  for (const row of rows.filter((item) => verdict(item) === 'wrong')) console.log(`  ticket ${row.ticket}: did [${row.actions}], right was [${row.expect}]`);
}

/** What the hybrid would give: the workflow's recording, with the agent's one for the tickets it passed on. */
if (!process.argv[2]) {
  const workflow = read(new URL('workflow-v2.jsonl', folder));
  for (const name of ['agent-1.jsonl', 'agent-2.jsonl']) {
    const agent = new Map(read(new URL(name, folder)).map((row) => [row.ticket, row]));
    const merged = workflow.map((row) => (row.status === 'done' ? row : { ...agent.get(row.ticket), tokens: row.tokens + agent.get(row.ticket).tokens }));
    const total = (rows) => rows.reduce((sum, { tokens }) => sum + tokens, 0);
    console.log(`\nhybrid with ${name}: right ${merged.filter((row) => verdict(row) === 'right').length}, tokens ${total(merged)}, the agent alone ${total([...agent.values()])}`);
  }
}
