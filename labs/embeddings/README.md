# Embeddings lab

Three small embedding models on SciFact, in English and in the Polish translation from
BEIR-PL. Uses the metrics from `../retrieval-metrics`. Recorded on 2026-12-28 with
ONNX Runtime 1.32, PostgreSQL 18.7 and pgvector 1.0.0. The first run calculates all
vectors, which took about 40 minutes on a laptop.

```bash
docker run -d --name embeddings-lab -p 127.0.0.1:5439:5432 -e POSTGRES_PASSWORD=lab pgvector/pgvector:pg18
python3 -m venv .venv && .venv/bin/pip install -r labs/embeddings/requirements.txt
PYTHON=.venv/bin/python bash labs/embeddings/run.sh
docker exec -i embeddings-lab psql -q -U postgres < labs/embeddings/06_storage.sql
```

- `01_dimensions.py` shortened vectors, half precision, and one bit per number
- `02_mixed.py` vectors of two models in one table, similarity ranges, missing prefixes
- `03_languages.py` English and Polish questions and documents
- `04_one_table.py` documents that exist in only one language
- `05_migration.py` filling a second column while the text changes
- `06_storage.sql` size of tables and indexes
- `07_queries.sql` checks that the queries from the article use their index
