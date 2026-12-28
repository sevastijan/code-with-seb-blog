# LangGraph lab

Scripts behind the series on LangGraph. No API key is needed: the model is
scripted and always gives the same answers.

Recorded on 2026-12-28 with langgraph 1.3.6, langchain 1.7.1,
langgraph-checkpoint-postgres 3.3.0, Python 3.12 and Postgres 16.14 in Docker,
on an Apple M2 Pro. Expect the same behaviour and different milliseconds.

## Run

The runner starts its own Postgres container, bound to localhost, and removes
it at the end. It takes a few minutes.

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/langgraph/requirements.txt
PYTHON=.venv/bin/python bash labs/langgraph/run.sh
```

`03_storage.py` drops everything in the database it is given. Never point
`LAB_DB` at a database you need.

## Files

- `01_same_agent.py` one agent as a plain loop, `create_agent` and `StateGraph`: overhead, import time, loop limits
- `02_crash.py` kills the process inside a run in each durability mode, resumes, counts side effects
- `03_storage.py` size and turn time of a 300-turn chat, pruning, `DeltaChannel`
- `04_production.py` changed graphs and paused threads, parallel branches, overlapping runs, retry defaults
- `05_fixes.py` the guarded resume, the node alias, the thread lock and the tests from the articles
- `06_renamed_node.py` the renamed node again, on Postgres, for three ways of stopping
