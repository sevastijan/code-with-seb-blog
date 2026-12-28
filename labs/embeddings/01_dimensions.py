"""Shorter vectors: a model trained for it (nomic) and one that was not (bge), and one bit per number."""
from common import *
for m, sizes in {"nomic": (768, 512, 256, 128, 64), "bge": (384, 256, 128, 64)}.items():
    ids, qs, qrels, q, d = vectors(m, "scifact"); print(m); base = None
    for n in sizes: s = line(f"{n} numbers, {n * 4} bytes", rank(cut(q, n, m == "nomic"), cut(d, n, m == "nomic"), ids, qs), qrels, base); base = s if base is None else base
    bits = np.sign(d) @ np.sign(q).T; first = np.argsort(-bits.T, axis=1, kind="stable"); line(f"1 bit per number, {q.shape[1] // 8} bytes", {x: [ids[i] for i in first[n][:100]] for n, x in enumerate(qs)}, qrels, base)
    run = {}
    for n, x in enumerate(qs): c = first[n][:100]; run[x] = [ids[i] for i in c[np.argsort(-(d[c] @ q[n]), kind="stable")]]
    line("1 bit, best 100 sorted again with full", run, qrels, base); h = rank(q.astype(np.float16).astype(np.float32), d.astype(np.float16).astype(np.float32), ids, qs); line("half precision", h, qrels, base)
