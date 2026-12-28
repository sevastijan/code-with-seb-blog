# RAG index update lab

Scripts for two articles: [embedding only the chunks that changed](https://www.codewithseb.com/blog/rag-index-update-changed-chunks)
and [an HNSW index after many updates](https://www.codewithseb.com/blog/hnsw-index-vacuum-reindex).

| File | What it does |
|---|---|
| `00-fetch.mjs` | Downloads the API documentation of four Node.js releases into `data/` |
| `cut.mjs` | Five ways to cut a document into passages |
| `01-changed-chunks.mjs` | Counts how many passages are new in each release |
| `02-sync.mjs` | Updates two tables step by step and compares the result with a full rebuild |
| `embed.py` | Embeds sentences from SQuAD for the next script |
| `03_churn.py` | Replaces rows in rounds and measures size, recall, time and missing rows |

## Run it

Postgres with pgvector, for example:

```bash
docker run -d --name pgv -p 5545:5432 -e POSTGRES_HOST_AUTH_METHOD=trust pgvector/pgvector:pg18
export DATABASE_URL=postgresql://postgres@127.0.0.1:5545/postgres
npm install && node 00-fetch.mjs && node 01-changed-chunks.mjs && node 02-sync.mjs
pip install -r requirements.txt && python embed.py && python 03_churn.py
```

Every run creates its own schema and deletes nothing. `03_churn.py` takes about 20 minutes.
The Node.js documentation is under the MIT license, SQuAD under CC BY-SA 4.0.
