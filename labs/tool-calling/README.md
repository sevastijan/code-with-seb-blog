# Tool calling lab

Scripts behind the series on LLM tool calling. The tools are local simulations, and code scores every
answer.

Recorded on 2026-12-28 through OpenRouter with Python 3.13. All runs together cost about 1.3 USD.

## Run

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/tool-calling/requirements.txt
cd labs/tool-calling
export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=2                     # paid models are refused without it
python 01_contract.py openai/gpt-6-luna --errors
```

The client, cache and budget come from `labs/prompt-chaining/llm.py`.

## Files

- `01_contract.py` the same tools with their rules nowhere, in the schema, in the descriptions, in both
- `02_error_messages.py` three failures with three error texts each, in a real tool loop
- `03_double_write.py` a refund that times out, with four designs of the tool. Llama 3.1 8B is missing: its provider rejects calls with a number sent as a string
- `04_many_tools.py` 10, 50 and 200 tools, a tool search with and without aliases, and merged tools
