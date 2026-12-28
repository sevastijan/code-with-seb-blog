# Hybrid search lab

Keyword search in Postgres, vectors from pgvector, and ways to combine them, measured on
SciFact (300 questions) and NFCorpus (323 questions). Uses the loader and metrics from
`../retrieval-metrics`. Recorded on 2026-12-28 with PostgreSQL 18.7, pgvector 1.0.0 and
bge-small-en-v1.5.

```bash
docker run -d --name hybrid-lab -p 127.0.0.1:5439:5432 -e POSTGRES_PASSWORD=lab pgvector/pgvector:pg18
python3 -m venv .venv && .venv/bin/pip install -r labs/hybrid-search/requirements.txt
PYTHON=.venv/bin/python bash labs/hybrid-search/run.sh
```

- `fusion.py`, `00_fusion_checks.py` the functions from the article and their tests
- `01_keyword.py` Postgres ranking functions against BM25
- `02_fusion.py` rank fusion and weighted scores, with intervals for the difference
- `03_codes.py`, `05_spelling.py` 2,000 invented error codes, typed in three ways
- `hybrid.sql`, `04_sql.py` the whole search in one statement, checked against Python
