# Agent loop lab

Code behind the series on the agent loop and its limits. No framework, no paid model.

Recorded on 2026-12-28 with Node.js 22.24, Python 3.13, llama-cpp-python 0.3.38 and Qwen3.5-4B (Q4_K_M, GGUF),
on 4 CPU cores. The model is small on purpose: it runs anywhere and makes mistakes that a loop has to survive.

- `loop.mjs` is the agent loop. `model.mjs` makes one call to a model.
- `limits.mjs` holds the guard for steps, money and time, and a deadline for tools.
- `detect.mjs` holds four detectors for an agent that is stuck.
- `scripted.mjs` is a model that follows a script, for exact and free tests.
- `naive.mjs` compares the tutorial loop with this one in five bad moments.
- `cost.mjs` computes the price of the same run with short and long tool results.
- `stuck.mjs` records real runs with tools that never help. `replay.mjs` runs the detectors on the recordings in `results/`: `stuck.jsonl`, and `hint.jsonl` with the hint switched on.
- `server.py` answers like the Claude Messages API and is backed by a local GGUF file.

## Run

```bash
node --test
node naive.mjs
node cost.mjs
node replay.mjs
```

The scripts above need nothing but Node.js. For runs with a real model, start the server first:

```bash
pip install llama-cpp-python jinja2
python server.py /path/to/Qwen3.5-4B-Q4_K_M.gguf 8111
node example.mjs
node stuck.mjs 2 results/new.jsonl
```

To use a hosted model with the same API, set `MODEL_URL`, `MODEL_KEY` and `MODEL_NAME`. That costs money.
Replies vary between runs, so your recordings will differ from mine.
