# Prompt chaining and routing lab

Scripts behind the series on prompt chaining, LLM routing and parallel calls.
The orders, tickets and dates are generated, so every answer is scored by code.

Recorded on 2026-12-28 through OpenRouter with Python 3.13. All model scripts
together cost under 2 USD. Expect similar results and different seconds.

## Run

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/prompt-chaining/requirements.txt
cd labs/prompt-chaining
python 04_parallel.py                       # offline, no key needed

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=1                     # paid models are refused without it
python 01_chain_vs_single.py anthropic/claude-haiku-5.5
```

Answers are cached in `.cache/`, so a repeated run is free. The budget counts
everything in the cache.

## Files

- `llm.py` the client: cache, budget, retries
- `01_chain_vs_single.py` one prompt, three model steps, and code in the middle, on orders with 3, 12 and 30 lines
- `02_error_propagation.py` a damaged extraction and whether the next step notices
- `03_routing.py` five routing strategies scored on recorded answers of two models
- `04_parallel.py` fan-out latency, failures, rate limits and the `run_steps` helper, simulated
- `05_gate.py` the code gate between two steps, on real extraction errors
- `06_voting.py` majority of three and five answers

## Models used in the articles

`anthropic/claude-haiku-5.5`, `anthropic/claude-sonnet-5.6`, `openai/gpt-6-luna`,
`openai/gpt-6.2-sol`, `mistralai/mistral-5-nano`, `meta-llama/llama-3.1-8b-instruct`
