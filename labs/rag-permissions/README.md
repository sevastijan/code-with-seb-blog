# RAG permissions lab

Permissions, cache keys and document versions in vector search. Recorded on 2026-12-28 with
PostgreSQL 18.7, pgvector 1.0.0, bge-small-en-v1.5 and nomic-embed-text-v1.5. The documents are the
public data sets SciFact and NFCorpus. Folders, groups and people are generated.

The models and data are the same as in `labs/embeddings`: follow its README and set
`LAB_DATA`, `LAB_MODELS` and `DATABASE_URL`. Then run the files in order.

- `01_setup.py` 8,816 documents in 200 folders by topic, 40 groups, 300 people (schema `acl`)
- `02_filter.py` the filter after the search and inside it
- `03_change.py` what a change of rights costs
- `04_versions.py` two versions of 24 rules
- `05_cache.mjs`, `cache-key.js` the key of the answer cache
