# Retry and backoff lab

Simulations in virtual time with a fixed seed, and the retry function from the articles.
Recorded on 2026-12-28 with Node.js 22. No dependencies.

```bash
cd labs/retry-backoff && for f in 0*.js; do node "$f"; done
```

- `01_jitter.js` 1,000 clients that fail together, five ways to wait
- `02_storm.js` a 10-second outage, with and without retries, a budget, and a server that drops old calls
- `03_layers.js` attempts multiplied by layers
- `retry.js`, `04_retry_checks.js` the retry function, the budget, and their tests
