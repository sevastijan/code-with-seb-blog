# Agent patterns lab

Review and planning compared with simpler ways, on a small local model. Recorded on 2026-12-28 with
`mlx-community/Qwen3-1.7B-4bit` (revision `3b1b176`), temperature 0.7. Needs a Mac with Apple silicon.
The model folder is shared with `labs/llm-judge`.

- `01_review.py` a text with four rules: one attempt, review by the model, review by code, new attempts
- `02_plan.py` questions with one to three facts and a chain: loop, or plan first
- `03_repairs.py` what a repair changes in a rejected text
- `04_better.py` repairs without the old text, and one tool in place of a chain
