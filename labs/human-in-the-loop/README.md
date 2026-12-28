# Human in the loop lab

Code behind the series on approvals in AI agents. All data is invented.

Recorded on 2026-12-28 with Node.js 22.24, Postgres 16.16, pg 8.x and Qwen3.5-4B (Q4_K_M) behind the server of the
`agent-loop` lab.

- `ask.mjs` lets the agent decide when to ask a person, on the tickets of the `agent-or-workflow` lab.
- `gates.mjs` counts questions and mistakes for five places of the approval, on recorded runs.
- `approvals.mjs` keeps a paused run and its approval in Postgres. `simple.mjs` is the first version most people write.
- `cases.mjs` plays eight situations between the question and the answer against both.
- `resume.mjs` pauses in one process and continues in another, with a real model.
- `rejection.mjs` checks what the agent tells the customer after a no.

## Run

`cases.mjs` and `resume.mjs` drop and create tables, so use a throwaway database.

```bash
npm install
node gates.mjs
PGHOST=/path/to/socket PGUSER=admin PGDATABASE=postgres node cases.mjs
```

`ask.mjs`, `resume.mjs` and `rejection.mjs` need the model server. The double click in `cases.mjs` is a race, so the
simple version pays twice in most runs, not in all.
