from pgload import *
for name in ("scifact", "nfcorpus"):
    runs, qrels, asked = setup(name); vec, bm = runs["vector"], runs["keyword"]; pg = keyword(name, asked, rank="ts_rank(search, query, 1)"); strict = keyword(name, asked, AND); print(name)
    for label, r in {"vector": vec, "RRF vector + BM25": rrf(vec, bm), "RRF vector + Postgres any": rrf(vec, pg), "RRF vector + Postgres all": rrf(vec, strict), **{f"RRF vector + BM25, k={k}": rrf(vec, bm, k=k) for k in (1, 10, 200)}, "RRF, vector twice the weight": rrf(vec, bm, weights=[2, 1]), "RRF, 10 candidates each": rrf(vec, bm, depth=10)}.items(): report(label, r, qrels); print("     against vector:", paired(vec, r, qrels)) if label != "vector" else None
    docs = [json.loads(l) for l in open(ROOT / name / "corpus.jsonl")]; ids = [d["_id"] for d in docs]; texts = [f"{d['title']}\n{d['text']}" for d in docs]; qs = list(asked)
    v = embed([PREFIX + asked[q] for q in qs]) @ embed(texts).T; b = bm25(texts, [asked[q] for q in qs]); norm = lambda m: (m - m.min(1, keepdims=True)) / (m.max(1, keepdims=True) - m.min(1, keepdims=True) + 1e-9)
    for a in (.5, .7, .8, .9): o = np.argsort(-(a * norm(v) + (1 - a) * norm(b)), axis=1, kind="stable")[:, :100]; r = {q: [ids[i] for i in o[n]] for n, q in enumerate(qs)}; report(f"weighted scores, vector {a}", r, qrels); print("     against vector:", paired(vec, r, qrels))
