# Lab: canary releases and shadow traffic

Code behind two articles: [Canary release for prompts and models](https://www.codewithseb.com/blog/canary-release-llm-prompts)
and [Shadow deployment](https://www.codewithseb.com/blog/shadow-deployment-traffic-mirroring).

| File | What it does |
|---|---|
| `canary/assignment.mjs` | Overlap of two rollouts with and without the release name in the hash |
| `canary/statistics.mjs` | Answers needed to notice a rise in bad ones; one check, repeated checks and a sequential test |
| `shadow/compose.yaml` | A service, a slow shadow of it, and three proxies: Node.js, nginx and Envoy |
| `shadow/client.mjs` | Latency of the user's request for each way of copying |
| `shadow/keepalive.sh` | The second request on one nginx connection, with and without a timeout for the copy |
| `shadow/compare.mjs` | Real differences between two versions behind fields that always change |

## Run it

Needs Node.js 22 or newer and Docker.

```bash
node canary/assignment.mjs && node canary/statistics.mjs && node shadow/compare.mjs
cd shadow
docker compose up -d && docker compose run --rm client && sh keepalive.sh
docker compose down
```

The statistics are simulations with a fixed seed, on generated answers. No model is called.
