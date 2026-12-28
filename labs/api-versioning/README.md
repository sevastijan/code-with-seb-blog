# API versioning lab

Scripts behind the series on API versioning.

Recorded on 2026-12-28 with Node 22.24, Python 3.11, Java 17, Go and nginx 1.24
on Linux. Generators: openapi-typescript, hey-api, openapi-generator 7.29.0,
datamodel-code-generator 0.118.0 and oapi-codegen 2.9.0. Diff tools: oasdiff
1.46.0, openapi-changes 0.6.0 and openapi-diff 2.1.8.

## Run

```bash
bash labs/api-versioning/01-clients.sh
bash labs/api-versioning/02-diff-tools.sh
bash labs/api-versioning/03-cache.sh
node labs/api-versioning/04-transforms.mjs
NODE_USE_ENV_PROXY=1 OPENROUTER_API_KEY=... node labs/api-versioning/05-agents.mjs
```

The first script downloads about 100 MB of generators and libraries. The last
one calls paid models. 420 runs cost $0.18.

## Files

- `changes.mjs` one order API and 19 changes to it
- `server.mjs` serves every changed response and writes one spec per change
- `01-clients.sh` eight clients in four languages read each response
- `02-diff-tools.sh` which changes stop a CI job, for three diff tools
- `03-cache.sh` two versions of one URL behind an nginx cache
- `versions.mjs` dated versions with one step per breaking change
- `04-transforms.mjs` checks the steps and times chains of 0 to 100
- `05-agents.mjs` three models use an API that no longer matches its description

## Limits

- One small order object. Your schema has other weak points.
- The agent task has one tool and five sentences of documentation. Models are
  random, so expect the same pattern and not the same counts.
- The transform steps rename a field and copy an object. Steps that do more
  work cost more.
