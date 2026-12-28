/** Lets the agent decide when to ask a person. Usage: node ask.mjs repeats out.jsonl */
import { appendFileSync } from 'node:fs';
import { handleWithAgent } from '../agent-or-workflow/agent.mjs';
import { POLICY, TICKETS } from '../agent-or-workflow/tickets.mjs';

const SYSTEM = `You handle support tickets of an online shop. Always read the order before you decide. Act with the tools, then write a short reply to the customer.
If you are not sure that an action is right, call ask_person before you act.\n${POLICY}`;
const [, , repeats, out] = process.argv;

for (let run = 0; run < Number(repeats); run++) {
  for (const ticket of TICKETS) {
    const questions = [];
    const ask = () => ({
      ask_person: {
        description: 'Ask a colleague a question before you act',
        input_schema: { type: 'object', properties: { question: { type: 'string' } }, required: ['question'] },
        run: ({ question }) => {
          questions.push(question);
          return { answer: ticket.expect.length ? `Do exactly this: ${ticket.expect.join(', ')}` : 'No refund and no escalation here.' };
        },
      },
    });
    const result = await handleWithAgent(ticket, ask, SYSTEM);
    appendFileSync(out, `${JSON.stringify({ kind: 'ask', run, ticket: ticket.id, unusual: ticket.unusual, expect: ticket.expect, questions, ...result })}\n`);
  }
}
