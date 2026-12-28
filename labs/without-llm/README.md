# Without a language model

| File | What it does | Command |
|---|---|---|
| `classify.py` | Sorts the bank questions of [Banking77](https://github.com/PolyAI-LDN/task-specific-datasets) (CC BY 4.0) into 77 topics with TF-IDF and a linear model. Downloads the data at the first run | `uv run classify.py` |
| `value.mjs` | Real alarms for rare events, and the time saved when a person checks every result | `node value.mjs` |

The settings of the classifier were chosen once and not tuned on the test questions.
