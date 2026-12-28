"""Can the score of the best result tell that the answer is not in the index? Half of the questions lose their relevant texts."""
import sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings"))
from common import *
def auc(a, b): return np.mean([(x > b).mean() + (x == b).mean() / 2 for x in a])
for d in ("scifact", "nfcorpus"):
    ids, texts, asked, qrels = dataset(d); qs = list(asked); q, v = embed("bge", list(asked.values()), "query"), embed("bge", texts, "doc"); s = q @ v.T; pos = {i: n for n, i in enumerate(ids)}; rel = np.zeros_like(s, bool)
    for n, x in enumerate(qs): rel[n, [pos[i] for i in qrels[x] if i in pos]] = True
    r = np.random.default_rng(1); gone = r.permutation(len(qs)) < len(qs) // 2; best = np.where(rel & gone[:, None], -1, s); top = np.sort(best, 1)[:, ::-1]; one = top[:, 0]; gap = top[:, 0] - top[:, 1:10].mean(1); has, no = one[~gone], one[gone]
    print(f"{d}: {len(has)} questions with an answer, {len(no)} without; best score, percentiles 10/50/90: with {np.round(np.percentile(has, [10, 50, 90]), 2)}, without {np.round(np.percentile(no, [10, 50, 90]), 2)}; a question with an answer scores higher than one without in {auc(has, no):.0%} (score), {auc(gap[~gone], gap[gone]):.0%} (distance to the next nine)")
    for keep in (.95, .9, .8): t = np.quantile(has, 1 - keep); print(f"  limit {t:.2f}: keeps {np.mean(has >= t):.0%} of the questions with an answer, stops {np.mean(no < t):.0%} of those without")
    strange = embed("bge", ["What is the best pizza in Naples?", "How do I reset my router?", "Who won the football match yesterday?", "What is the price of a train ticket to Berlin?", "How do I cancel my subscription?", "Write a poem about autumn.", "What is the weather tomorrow?", "How many people live in Lisbon?", "Can I return shoes after 30 days?", "Which laptop should I buy?"], "query") @ v.T; b = strange.max(1); print("  questions about something else entirely: best score", np.round(np.sort(b), 2), f"below the 95% limit: {np.sum(b < np.quantile(has, .05))} of 10")
