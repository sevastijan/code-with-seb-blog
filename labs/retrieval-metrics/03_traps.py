"""Ways to get a different number from the same results."""
from data import load
from metrics import *
import numpy as np
rng = np.random.default_rng(1)
for name in ("scifact", "nfcorpus"):
    runs, qrels = load(name); r = runs["vector"]; print("==", name)
    mean = lambda f, qs=qrels: np.mean([f(r[q], qs[q]) for q in qs])
    print(f"recall@10 {mean(lambda x, q: recall(x, q, 10)):.3f}  capped at k {mean(lambda x, q: len(set(x[:10]) & q.keys()) / min(len(q), 10)):.3f}  hit@10 {mean(lambda x, q: hit(x, q, 10)):.3f}")
    print(f"pooled recall@10 {sum(len(set(r[q][:10]) & qrels[q].keys()) for q in qrels) / sum(map(len, qrels.values())):.3f}")
    failed = [q for q in qrels if not hit(r[q], qrels[q], 10)]
    print(f"questions without a hit in 10: {len(failed)} of {len(qrels)}; MRR@10 {mean(lambda x, q: reciprocal_rank(x, q, 10)):.3f}, skipping them {np.mean([reciprocal_rank(r[q], qrels[q], 10) for q in qrels if q not in failed]):.3f}")
    print("duplicates: same doc returned 3 times,", end=" ")
    dup = {q: [d for d in r[q] for _ in range(3)] for q in qrels}
    print(f"nDCG@10 {np.mean([ndcg(dup[q], qrels[q], 10) for q in qrels]):.3f} (max {np.max([ndcg(dup[q], qrels[q], 10) for q in qrels]):.2f})")
    for keep in (1, .5, .25):
        rows = []
        for _ in range(20):
            some = {q: {d: g for d, g in v.items() if rng.random() < keep} for q, v in qrels.items()}; some = {q: v for q, v in some.items() if v}
            rows.append([[np.mean([f(runs[s][q], some[q]) for q in some]) for f in (lambda x, q: recall(x, q, 10), lambda x, q: precision(x, q, 10), lambda x, q: reciprocal_rank(x, q, 10), lambda x, q: ndcg(x, q, 10))] for s in runs])
        a = np.mean(rows, 0); print(f"labels kept {keep:4.0%}: " + "  ".join(f"{s}: recall {v[0]:.2f} prec {v[1]:.2f} MRR {v[2]:.2f} nDCG {v[3]:.2f}" for s, v in zip(runs, a)))
