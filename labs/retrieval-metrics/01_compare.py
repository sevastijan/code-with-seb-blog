from data import load
from metrics import *
import numpy as np, pytrec_eval
M = {"hit@1": lambda r, q: hit(r, q, 1), "hit@5": lambda r, q: hit(r, q, 5), "hit@10": lambda r, q: hit(r, q, 10), "precision@5": lambda r, q: precision(r, q, 5), "precision@10": lambda r, q: precision(r, q, 10),
     "recall@5": lambda r, q: recall(r, q, 5), "recall@10": lambda r, q: recall(r, q, 10), "recall@20": lambda r, q: recall(r, q, 20), "recall@100": lambda r, q: recall(r, q, 100), "MRR@10": lambda r, q: reciprocal_rank(r, q, 10), "MRR@100": lambda r, q: reciprocal_rank(r, q, 100),
     "nDCG@10": lambda r, q: ndcg(r, q, 10), "nDCG@10 exp": lambda r, q: ndcg(r, q, 10, True), "MAP@100": lambda r, q: average_precision(r, q, 100)}
for name in ("scifact", "nfcorpus"):
    runs, qrels = load(name); n = np.array([len(v) for v in qrels.values()])
    print(f"== {name}: {len(qrels)} queries, relevant per query median {np.median(n):.0f}, max {n.max()}, over 10: {np.mean(n > 10):.0%}; best possible recall@10 {np.mean(np.minimum(n, 10) / n):.2f}, precision@10 {np.mean(np.minimum(n, 10) / 10):.2f}")
    print(f"{'':14}" + "".join(f"{s:>10}" for s in runs))
    for m, f in M.items(): print(f"{m:14}" + "".join(f"{np.mean([f(r[q], qrels[q]) for q in qrels]):10.3f}" for r in runs.values()))
    ev = pytrec_eval.RelevanceEvaluator(qrels, {"ndcg_cut.10", "recall.10", "recip_rank", "map"})
    out = ev.evaluate({q: {d: 1000.0 - i for i, d in enumerate(r)} for q, r in runs["vector"].items()})
    print("trec_eval, vector:", {k: round(np.mean([v[k] for v in out.values()]), 3) for k in ("ndcg_cut_10", "recall_10", "recip_rank", "map")})
