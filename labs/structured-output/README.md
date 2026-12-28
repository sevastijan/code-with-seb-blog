# Structured output lab

Scripts behind the series on LLM structured output. All inputs are generated or
written for the lab, and code scores every answer.

Recorded on 2026-12-28 through OpenRouter with Python 3.13, json-repair 0.64.11
and jsonrepair 3.15.0. The model scripts cost about 0.45 USD together.

## Run

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/structured-output/requirements.txt
cd labs/structured-output
python 03_truncated.py                      # offline
npm install jsonrepair && node 03_truncated.mjs
python 05_schema_changes.py                 # offline compatibility table

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=1                     # paid models are refused without it
python 01_ways_to_ask.py openai/gpt-6-luna
```

The client, cache and budget come from `labs/prompt-chaining/llm.py`.

## Files

- `01_ways_to_ask.py` prompt only, JSON mode and two schemas, with facts missing from the message
- `02_field_order.py` a reasoning field before or after the answer, with and without built-in reasoning, refusals counted
- `03_truncated.py`, `03_truncated.mjs` one answer cut at every character and repaired
- `04_repair_loop.py` what a model does with a validation error, with and without the source
- `05_schema_changes.py` compatibility of eight changes, and ticket labels before and after an enum change
