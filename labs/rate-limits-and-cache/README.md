# Rate limits and cache lab

The experiments behind the series on rate limits and caching for LLM apps.

Recorded on 2026-12-28 with Redis 8.12.2, node-redis 6.4.0, Node.js 22 and
bge-small-en-v1.5, everything on one machine.

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/rate-limits-and-cache/requirements.txt
PYTHON=$PWD/.venv/bin/python bash labs/rate-limits-and-cache/run.sh some-english-text.md some-code.c
```

- `limiters.js` fixed window, sliding log and token bucket as Lua scripts
- `01_burst.js` to `04_redis_down.js` bursts, races, clock skew and a failing Redis
- `07_llm_limits.js` a simulated provider limit in tokens, `08_estimate.js` characters per token
- `05_semantic_cache.py`, `06_pairs.py` wrong hits of a semantic cache (Quora questions from BEIR, downloaded)
- `10_single_flight.js` identical questions at the same moment
