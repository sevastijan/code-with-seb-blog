# Estimation lab

Code for the series on estimating traffic and cost. Needs Node 22 and no packages.

| File | What it shows | Command |
|---|---|---|
| `peak.mjs` | Average, busiest hour and busiest second of a day (simulation, the daily curve is made up) | `node peak.mjs` |
| `load.mjs`, `server.mjs` | Waiting times of a real server at 50% to 95% load, with random and with even arrivals | `node load.mjs` |
| `llm-cost.mjs` | Cost of conversations and agents from token counts and public prices. No model is called | `node llm-cost.mjs` |

`load.mjs` runs for about five minutes. `SECONDS=10 node load.mjs` is faster and less exact.
