from models import *
from metrics import ndcg, recall


def vectors(m, d):
    ids, texts, asked, qrels = dataset(d); return ids, list(asked), qrels, embed(m, list(asked.values()), "query"), embed(m, texts, "doc")


def cut(v, n, center=False):
    """First n numbers, length 1 again. nomic asks for a layer norm first, which here means: subtract the mean."""
    if center: v = v - v.mean(1, keepdims=True)
    v = v[:, :n]; return v / np.linalg.norm(v, axis=1, keepdims=True)


def rank(q, d, ids, qs, k=100):
    o = np.argsort(-(q @ d.T), axis=1, kind="stable")[:, :k]; return {x: [ids[i] for i in o[n]] for n, x in enumerate(qs)}


def score(run, qrels): return np.array([ndcg(run[q], qrels[q], 10) for q in qrels])


def line(label, run, qrels, base=None):
    s = score(run, qrels); r = np.mean([recall(run[q], qrels[q], 10) for q in qrels]); extra = ""
    if base is not None: d = s - base; g = np.random.default_rng(1); b = d[g.integers(0, len(d), (10000, len(d)))].mean(1); extra = f"  change {d.mean():+.3f} [{np.percentile(b, 2.5):+.3f},{np.percentile(b, 97.5):+.3f}]"
    print(f"  {label:44} nDCG@10 {s.mean():.3f}  recall@10 {r:.3f}{extra}", flush=True); return s
