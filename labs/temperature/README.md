# Temperature lab

Scripts behind the series on temperature, top-p and determinism. Recorded on 2026-12-28 with
Python 3.13, PyTorch 2.16 and Transformers 5.27 on a processor with 4 cores.

## Run

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/temperature/requirements.txt
cd labs/temperature
python 01_distribution.py            # exact probabilities, no key needed
python 02_tasks.py                   # labels and names, about 15 minutes
python 03_batch.py 24 100            # greedy texts alone and in batches, about 15 minutes
python 03_batch.py 24 100 half       # float32 against bfloat16, about a minute

export OPENROUTER_API_KEY=...
export LAB_BUDGET_USD=0.1            # paid models are refused without it
python 04_api.py qwen/qwen4-35b-a3b
```

The models are Qwen2.5 1.5B and 0.5B, downloaded from Hugging Face on the first run. The hosted part
uses the client in `labs/prompt-chaining/llm.py`.
