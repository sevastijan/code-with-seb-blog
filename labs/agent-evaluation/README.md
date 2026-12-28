# Agent evaluation lab

A small support agent with four tools and an invented shop, run 400 times: ten cases, two prompts,
20 runs each. Recorded on 2026-12-28 with `mlx-community/Qwen3-1.7B-4bit` (revision `3b1b176`),
temperature 0.7. Needs a Mac with Apple silicon. The model folder is shared with `labs/llm-judge`.

- `agent.py` the tools, the shop and the loop
- `cases.py` ten cases, each with a check of the result and a check of the way
- `01_collect.py` runs everything and writes `runs.jsonl` (about six minutes)
- `02_report.py` all numbers in the articles, from the saved runs
