"""Votes of people and of GPT-4 on the same pairs of answers (MT-Bench, CC-BY 4.0). Winner is stored for a fixed order of the two models."""
import os, collections, numpy as np, pyarrow.parquet as pq
D = os.environ.get("JUDGE_DATA", "data"); FLIP = {"model_a": "model_b", "model_b": "model_a"}
def load(split):
    out = collections.defaultdict(list); size = {}
    for r in pq.read_table(f"{D}/{split}.parquet").to_pylist():
        a, b, w = r["model_a"], r["model_b"], r["winner"] if r["winner"].startswith("model") else "tie"
        la, lb = (sum(len(m["content"]) for i, m in enumerate(r[c]) if m["role"] == "assistant" and i < 2 * r["turn"]) for c in ("conversation_a", "conversation_b"))
        if a > b: a, b, w, la, lb = b, a, FLIP.get(w, w), lb, la
        k = (r["question_id"], a, b, r["turn"]); out[k].append((r["judge"], w)); size[k] = (la, lb)
    return out, size
def kappa(x, y):
    x, y = np.array(x), np.array(y); p = (x == y).mean(); e = sum((x == c).mean() * (y == c).mean() for c in set(x) | set(y)); return (p - e) / (1 - e)
