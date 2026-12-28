# Retrieval metrics lab

Recall, precision, MRR and nDCG in plain Python, checked against trec_eval, and the
experiments behind the series on measuring retrieval.

Recorded on 2026-12-28 with bge-small-en-v1.5 on two BEIR test sets, SciFact (300
questions) and NFCorpus (323 questions). The datasets are downloaded, not included.

```bash
python3 -m venv .venv && .venv/bin/pip install -r labs/retrieval-metrics/requirements.txt
PYTHON=.venv/bin/python bash labs/retrieval-metrics/run.sh
```

- `metrics.py` the metrics
- `data.py` loads a dataset and ranks it with keywords, vectors, and both combined
- `01_compare.py` every metric for every search, with a check against trec_eval
- `02_sample_size.py` how often a small set of questions picks the wrong winner
- `03_traps.py` averaging, skipped failures, duplicates and missing labels
- `04_example.py` the worked example
