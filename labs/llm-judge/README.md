# LLM judge lab

How often a model judge agrees with people, and how easily a small one is misled. Recorded on 2026-12-28.

- Data: `lmsys/mt_bench_human_judgments` at revision `f7d2896`, CC-BY 4.0. Put the two files into `data/`
  as `human.parquet` and `gpt4_pair.parquet`.
- Local judge: `mlx-community/Qwen3-1.7B-4bit` at revision `3b1b176`, in the folder `model/`. Needs a Mac
  with Apple silicon.

- `01_agreement.py` people with people, people with GPT-4, length, number of labels
- `02_position.py` the same pair in both orders, added filler, a claim of quality (about 5 minutes)
- `03_averages.py` win rates per model, agreement per group of questions
- `04_one_by_one.py` one answer at a time
