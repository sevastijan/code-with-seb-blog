# AI quality gate lab

Scripts behind the series on testing prompts in a pipeline. No paid model is
used: Qwen2.5 1.5B Instruct runs on the processor.

Recorded on 2026-12-28 with Python 3.13, torch 2.16, transformers 5.27 and
Node 22.24 on a Linux machine with 4 CPUs and 16 GB. One pass over 200 cases
took about 100 seconds in bfloat16. The model is a download of 3 GB.

## Run

```bash
cd labs/ai-quality-gate
node gate.mjs results/baseline.json results/explained.json   # uses the stored answers
node --test
node 03-simulate.mjs

pip install -r requirements.txt     # only to measure again
python 00_cases.py
python 01_prompts.py                # skips versions that have a file in results/
python 02_repeat.py
```

## Files

- `gate.mjs` the gate, `gate.test.mjs` its tests
- `prompts.py` six versions of one prompt
- `data/cases.json` 200 questions from [BANKING77](https://huggingface.co/datasets/PolyAI/banking77)
  by PolyAI, licensed under CC BY 4.0, with ten of the topics renamed
- `results/` every answer of the model
- `03-simulate.mjs` false alarms and missed damage for five rules

## Limits

- One small model and one short task. Long answers vary much more.
- Results at temperature 0 can differ on another processor, see
  `/blog/llm-temperature-0-not-deterministic`.
- The field `urgent` has no correct answers, so the gate does not check it.
