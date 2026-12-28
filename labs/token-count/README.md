# Token count lab

The same content in five languages and five data formats, counted by local tokenizers and by the
providers. Recorded on 2026-12-28.

```bash
pip install -r labs/token-count/requirements.txt
cd labs/token-count
python 01_texts.py              # local tokenizers, no key needed

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.05      # paid models are refused without it
python 02_api.py                # tokens on the bill of five hosted models
```

`02_api.py` sends each text once and subtracts the tokens of an empty message. The hosted part uses the
client in `labs/prompt-chaining/llm.py`, which stores every answer locally.
