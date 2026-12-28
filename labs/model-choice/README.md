# Model choice lab

Scripts behind the series on choosing a model, fallback and retirement. Recorded on 2026-12-28 with
Python 3.13.

- `01_own_test.py` - nine models on two tasks: right answers, real cost and time
- `02_fallback_matrix.py` - nine request features on nine models, strict and normal
- `03_deprecations.py` - notice periods from the public pages of OpenAI and Anthropic, no key needed

## Run

```bash
pip install -r labs/model-choice/requirements.txt
cd labs/model-choice
python 03_deprecations.py

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.5            # paid models are refused without it
python 01_own_test.py 40
python 02_fallback_matrix.py
```

The tasks come from `labs/prompt-chaining` and `labs/prompt-versioning`, and the client from
`labs/prompt-chaining/llm.py`.
