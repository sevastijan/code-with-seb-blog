# Agent or workflow lab

The same 40 support tickets, handled by an agent and by a workflow. The shop, the customers and the rules are invented.
30 tickets are ordinary. 10 are unusual: a missing or wrong order number, or two orders in one message.

Recorded on 2026-12-28 with Node.js 22.24 and Qwen3.5-4B (Q4_K_M) behind the server of the `agent-loop` lab.

- `tickets.mjs` holds the orders, the tickets with the right actions, and the refund rules as text.
- `agent.mjs` gives the model four tools and the rules.
- `workflow.mjs` keeps the path and the rules in code. The model labels the ticket and writes the reply.
  It also holds the hybrid: the fixed path first, the agent for what doesn't fit.
- `compare.mjs` runs all tickets, `report.mjs` counts the recordings in `results/`.

## Run

```bash
node report.mjs
```

For new runs, start the server from `../agent-loop` first:

```bash
node compare.mjs agent 1 results/new-agent.jsonl
node compare.mjs hybrid 1 results/new-hybrid.jsonl
```

40 tickets show a pattern, not a rate you can use for planning. Replies vary, so your counts will differ a little.
