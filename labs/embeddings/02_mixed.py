"""Two models with vectors of the same length. What if they meet in one table?"""
from common import *
ids, qs, qrels, qb, db = vectors("bge", "scifact"); _, _, _, qe, de = vectors("e5", "scifact"); g = np.random.default_rng(3); half = g.random(len(ids)) < .5
base = line("bge, everything", rank(qb, db, ids, qs), qrels); line("e5, everything", rank(qe, de, ids, qs), qrels); line("e5 question, bge documents", rank(qe, db, ids, qs), qrels); mixed = np.where(half[:, None], de, db); r = rank(qe, mixed, ids, qs); line("e5 question, half of the documents moved", r, qrels)
old = {i for i, h in zip(ids, half) if not h}; print(f"  documents from the old half in the top 10: {np.mean([len(set(r[q][:10]) & old) for q in qs]):.1f} of 10")
pos = {i: n for n, i in enumerate(ids)}
for m, q, d in (("bge", qb, db), ("e5", qe, de)):
    right = np.array([q[n] @ d[pos[x]] for n, k in enumerate(qs) for x in qrels[k] if x in pos]); other = (q @ d[g.integers(0, len(d), 300)].T).ravel(); print(f"  {m:6} similarity, random pair: median {np.median(other):.2f}, 99th percentile {np.percentile(other, 99):.2f}   right pair: median {np.median(right):.2f}, 5th percentile {np.percentile(right, 5):.2f}")
for m in ("bge", "e5"):
    _, texts, asked, _ = dataset("scifact"); q0 = embed(m, list(asked.values()), "query", prefix=""); line(f"{m}, question without its prefix", rank(q0, db if m == "bge" else de, ids, qs), qrels)
