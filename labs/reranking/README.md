# Reranking lab

Cross-encoders after vector search and after BM25, on SciFact and NFCorpus. Recorded on 2026-12-28 on
a MacBook with M2 Pro, 6 CPU threads, onnxruntime 1.32.0.

Models: `cross-encoder/ms-marco-MiniLM-L6-v2` as `minilm`, `mixedbread-ai/mxbai-rerank-xsmall-v1` as
`mxbai`, and bge-small-en-v1.5 for the first search. Put `model.onnx` and `tokenizer.json` of each into
`$LAB_MODELS/<name>/`. Data and `LAB_DATA` are the same as in `labs/embeddings`. `05_keyword_first.py` also needs `LAB_MODEL`, the folder from `labs/retrieval-metrics`.

- `01_quality.py` nDCG with 10, 20 and 50 candidates (slow, about half an hour on a CPU)
- `02_latency.py` time for one question
- `03_limit.py` shorter texts, and an answer at the end of a long text
- `04_deadline.js`, `rerank-or-keep.js` the time limit from the article and its tests
- `05_keyword_first.py` the same reranker after BM25
