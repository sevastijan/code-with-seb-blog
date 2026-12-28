/** Runs all tickets. Usage: node compare.mjs agent|workflow_v1|workflow|hybrid repeats out.jsonl */
import { appendFileSync } from 'node:fs';
import { handleWithAgent } from './agent.mjs';
import { TICKETS } from './tickets.mjs';
import { handleHybrid, handleWithWorkflow } from './workflow.mjs';

const [, , kind, repeats, out] = process.argv;
const handle = { agent: handleWithAgent, workflow_v1: (ticket) => handleWithWorkflow(ticket, { numbersFrom: 'model' }), workflow: handleWithWorkflow, hybrid: handleHybrid }[kind];
for (let run = 0; run < Number(repeats); run++) {
  for (const ticket of TICKETS) {
    const started = Date.now();
    const result = await handle(ticket);
    appendFileSync(out, `${JSON.stringify({ kind, run, ticket: ticket.id, unusual: ticket.unusual, expect: ticket.expect, ...result, seconds: (Date.now() - started) / 1000 })}\n`);
  }
}
