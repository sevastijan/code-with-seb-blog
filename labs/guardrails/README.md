# Guardrails lab

Measurements for the guardrails series, run on 2026-12-28 with Python 3.12 on a 4-core CPU.
No API keys. After the first download of the model and the datasets nothing leaves the machine.

| File | What it checks |
|---|---|
| `01_input_checks.py` | Word list against a small classifier on public attack and normal texts |
| `02_long_text.py` | The same attacks at the end of a long page, with four window sizes (about two minutes) |
| `03_stream.py` | What a user sees before an output guard blocks a streamed answer (standard library only) |
| `04_broken_guard.py` | A failing guard in OpenAI Agents SDK, NeMo Guardrails, LangChain and LiteLLM |
| `05_defaults.py` | Default failure setting of every LiteLLM guard that has one |
| `guarded.py`, `test_guarded.py` | A small wrapper that turns every failure into a clear decision, with tests |

```bash
python3.12 -m venv .venv && . .venv/bin/activate
pip install -r requirements.txt
python 01_input_checks.py
python -m unittest -v
```

Model: `protectai/deberta-v3-base-prompt-injection-v2` (Apache-2.0).
Data: `deepset/prompt-injections` (Apache-2.0), `lakera/gandalf_ignore_instructions` (MIT), `leolee99/NotInject` (MIT).
Revisions are pinned in the scripts. `normal_page.txt` was written for this test.
