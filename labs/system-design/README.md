# System design lab

Code for the series on the system design interview.

| File | What it shows | Command |
|---|---|---|
| `shortener.sh` | One PostgreSQL with two CPU cores and 20 million links: lookups and inserts per second. Needs Docker and about 5 GB of disk | `bash shortener.sh` |
| `assistant.mjs` | Traffic, tokens, memory, cost and latency of a support assistant, calculated from assumptions | `node assistant.mjs` |
