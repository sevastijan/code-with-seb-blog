# Long context lab

Two tests behind the posts on context windows. Recorded on 2026-12-28 through OpenRouter.

```bash
pip install -r labs/long-context/requirements.txt
cd labs/long-context
export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.6                    # paid models are refused without it
python 01_length.py qwen/qwen4-35b-a3b 30 400 1600 --answers
python 02_forgetting.py anthropic/claude-haiku-5.5 --answers

node clear.test.mjs                          # the function from the post, no key needed
```

- `01_length.py`: 25 questions about an order log of growing length, full log against a search for ten lines.
- `02_forgetting.py`: five ways to shorten a conversation, 16 questions about three conversations.

The client in `labs/prompt-chaining/llm.py` stores every answer locally.
