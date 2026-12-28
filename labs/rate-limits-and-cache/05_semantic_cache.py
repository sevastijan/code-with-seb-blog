"""How often a semantic cache returns the answer to a different question, by similarity threshold."""
import csv, json, os, pathlib, sys
import numpy as np
from embed import embed
D = pathlib.Path(os.environ["LAB_DATA"]) / "quora"; rng = np.random.default_rng(1)
docs = {d["_id"]: d["text"] for d in map(json.loads, open(D / "corpus.jsonl"))}
queries = {d["_id"]: d["text"] for d in map(json.loads, open(D / "queries.jsonl"))}
same = {}
for r in csv.DictReader(open(D / "qrels/test.tsv"), delimiter="\t"): same.setdefault(r["query-id"], set()).add(r["corpus-id"])
picked = rng.permutation(sorted(same)); known, new = picked[:1000], picked[1000:2000]
cached = {d for q in known for d in same[q]}; banned = {d for q in new for d in same[q]}
rest = [d for d in docs if d not in cached and d not in banned]; cached |= {rest[i] for i in rng.choice(len(rest), 20000 - len(cached), replace=False)}
ids = sorted(cached); store = embed([docs[i] for i in ids]); asked = list(known) + list(new); v = embed([queries[q] for q in asked])
score = v @ store.T; best = score.argmax(1); top = score.max(1); right = np.array([ids[b] in same[q] for q, b in zip(asked, best)]); n = len(asked)
print(f"{len(ids)} cached questions, {n} new ones, half of them with a known duplicate in the cache")
for t in (.80, .85, .90, .92, .94, .95, .96, .97, .98, .99):
    hit = top >= t; print(f"threshold {t:.2f}: hits {hit.mean():5.1%}  wrong among hits {1 - right[hit].mean():5.1%}  duplicates caught {(hit & right)[:1000].mean():5.1%}")
if len(sys.argv) > 1:
    w = [i for i in np.flatnonzero((top >= .95) & ~right)]; print(len(w)); rng.shuffle(w)
    for i in w[:40]: print(f"{top[i]:.3f} | {queries[asked[i]]} | {docs[ids[best[i]]]}")
