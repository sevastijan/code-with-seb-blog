# Prompt caching lab

Scripts behind the post on prompt caching. Recorded on 2026-12-28 through OpenRouter.

```bash
pip install -r labs/prompt-caching/requirements.txt
cd labs/prompt-caching
python 02_break_even.py                                # calculation, no key needed

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.2                              # paid models are refused without it
python 01_what_breaks_it.py anthropic/claude-haiku-5.5
python 01_what_breaks_it.py openai/gpt-6-luna
```

The hosted part uses the client in `labs/prompt-chaining/llm.py`, which stores every answer locally.
