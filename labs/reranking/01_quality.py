"""Does a reranker help? Best N from vector search, sorted again by a cross-encoder."""
from rerank import *
for d in ("scifact", "nfcorpus"):
    ids, texts, asked, qrels = dataset(d); q, v = embed("bge", list(asked.values()), "query"), embed("bge", texts, "doc"); qs = list(asked); pos = {i: n for n, i in enumerate(ids)}; run = rank(q, v, ids, qs, 100); print(d); base = line("vectors only", run, qrels)
    for m in ("minilm", "mxbai"):
        top, limit = (50, 512) if m == "minilm" else (20, 256); s = pairs(m, [(asked[x], texts[pos[i]]) for x in qs for i in run[x][:top]], limit=limit).reshape(len(qs), top)
        for n in (10, 20, 50, 100):
            if n > top: continue
            line(f"{m}, best {n}, up to {limit} tokens", {x: [run[x][i] for i in np.argsort(-s[k][:n], kind='stable')] + run[x][n:] for k, x in enumerate(qs)}, qrels, base)
    print(f"  best possible with 10/20/50/100 candidates:", *[f"{np.mean([min(10, sum(i in qrels[x] for i in run[x][:n])) / min(10, len(qrels[x])) for x in qs]):.3f}" for n in (10, 20, 50, 100)])
