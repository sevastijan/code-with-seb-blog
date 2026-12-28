# Prompt versioning lab

Scripts behind the series on prompt versions and rollback. Recorded on 2026-12-28 with Python 3.13.

- `01_small_edits.py` - how many of 48 labels change after seven small edits of one prompt
- `02_rollback.py` - does a rollback stop a coupon offer in conversations that already contain it

## Run

```bash
pip install -r labs/prompt-versioning/requirements.txt
cd labs/prompt-versioning
export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.1            # paid models are refused without it
python 01_small_edits.py anthropic/claude-haiku-5.5
python 02_rollback.py anthropic/claude-haiku-5.5 --texts
```

Both scripts use the client in `labs/prompt-chaining/llm.py`, which caches every answer, so a second
run is free. All five models together cost about 0.08 USD.
