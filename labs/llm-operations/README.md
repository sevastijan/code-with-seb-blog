# Cost per task and quality alerts

Run with Node 22.13 or newer. No packages, no model and no account. Rates and prices are assumptions at the top of each file.

| File | What it does |
|---|---|
| `cost-per-task.mjs` | Price of a task for a small model, a large one, and the small one first |
| `step-limit.mjs` | What a limit on agent steps does to cost and to solved tasks |
| `latency.mjs` | Median and 95th percentile of tasks made of several model calls |
| `report.mjs` | Cost per solved task as SQL, on invented rows in SQLite |
| `quality-alerts.mjs` | False alarms and delay of a daily limit, a rolling test and CUSUM (about 40 seconds) |
| `judge-noise.mjs` | How much of a quality drop an imperfect judge shows |
