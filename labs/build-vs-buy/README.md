# Build versus buy lab

Needs Node 22 and no packages.

| File | What it does | Command |
|---|---|---|
| `model.mjs` | Three-year cost of buying or building a support assistant, break-even and sensitivity. Everything except the list price is an assumption | `node model.mjs` |
| `churn.mjs` | Counts releases and breaking versions of npm packages in the last two years | `node churn.mjs` or `node churn.mjs react,vue` |

Set `NOW=2026-12-28` to repeat the count from the article.
