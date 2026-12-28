"""How often a small question set picks the wrong winner, and how small a change it can show."""
from data import load
from metrics import *
import numpy as np
rng = np.random.default_rng(1)
METRICS = {"recall@10": lambda r, q: recall(r, q, 10), "MRR@10": lambda r, q: reciprocal_rank(r, q, 10), "nDCG@10": lambda r, q: ndcg(r, q, 10)}
for name in ("scifact", "nfcorpus"):
    runs, qrels = load(name)
    for a, b in (("keyword", "vector"), ("vector", "hybrid"), ("keyword", "hybrid")):
        for m, f in METRICS.items():
            d = np.array([f(runs[b][q], qrels[q]) - f(runs[a][q], qrels[q]) for q in qrels]); full = d.mean(); row = []
            for n in (20, 50, 100, 200):
                s = np.round([rng.choice(d, n, replace=False).mean() for _ in range(5000)], 9)
                row.append(f"n={n}: wrong {np.mean(s * full < 0):4.0%} tie {np.mean(s == 0):4.0%} +-{1.96 * d.std() / n ** .5:.3f}")
            boot = d[rng.integers(0, len(d), (10000, len(d)))].mean(1)
            print(f"{name:9}{a}->{b:8}{m:10} {full:+.3f} [{np.percentile(boot, 2.5):+.3f},{np.percentile(boot, 97.5):+.3f}] better {np.sum(d > 0):3} worse {np.sum(d < 0):3} same {np.sum(d == 0):3}  " + "  ".join(row))
