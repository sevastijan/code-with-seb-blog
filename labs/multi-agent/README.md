# Multi-agent lab

Two questions about systems with more than one agent. No API key needed. Recorded on 2026-12-28 on a CPU
with Python 3, torch 2.16.0 and transformers 5.27.1.

- `01_handover.py [model] [--texts]`: 40 invented support chats with six facts each. A small open model
  writes the handover for the next agent, up to three times in a row, and code checks which facts are left.
  8 minutes for the 1.5B model and 13 for the 3B model. Default: `Qwen/Qwen2.5-1.5B-Instruct`, also run with `Qwen/Qwen2.5-3B-Instruct`.
- `02_split_cost.py [result tokens]`: a calculation of one agent, three specialists with a supervisor, and one
  agent that drops old tool results. The sizes are assumptions at the top of the file.
- `03_case_record.py`: a frozen record for the handover, with a check against the chat.

```bash
cd labs/multi-agent
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
.venv/bin/python 01_handover.py
python3 02_split_cost.py
python3 03_case_record.py
```
