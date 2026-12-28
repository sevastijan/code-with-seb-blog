# Agent memory lab

24 invented facts about users, a long conversation, and a small local model. Recorded on 2026-12-28 with
`mlx-community/Qwen3-1.7B-4bit` (revision `3b1b176`), without randomness. Needs a Mac with Apple silicon.
The model folder is shared with `labs/llm-judge`.

- `01_history.py` last messages, whole conversation, or a list of saved facts
- `02_changes.py` every fact changes once: which notes should the memory keep?
- `03_deletion.py` a late job writes after a deletion (only Python and SQLite)
- `04_race.sh` the same with two connections in PostgreSQL, in three versions
