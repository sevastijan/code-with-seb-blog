"""Time to rerank one question, alone on the machine. Model loaded, one warm-up call."""
import time
from rerank import *
ids, texts, asked, qrels = dataset("scifact"); q, v = embed("bge", list(asked.values()), "query"), embed("bge", texts, "doc"); qs = list(asked); pos = {i: n for n, i in enumerate(ids)}; run = rank(q, v, ids, qs, 100)
for m, sizes in (("minilm", (10, 20, 50, 100)), ("mxbai", (10, 20))):
    pairs(m, [("a", "b")], cache=False)
    for limit in (512, 256):
        for n in sizes:
            t = []
            for x in qs[:8 if n < 50 else 4]: s = time.perf_counter(); pairs(m, [(asked[x], texts[pos[i]]) for i in run[x][:n]], limit=limit, cache=False); t.append((time.perf_counter() - s) * 1000)
            print(f"  {m:7} {n:4} candidates, up to {limit} tokens: median {np.median(t):6.0f} ms", flush=True)
