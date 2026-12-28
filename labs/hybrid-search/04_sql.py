"""The whole search in one SQL statement: same result as Python, and how long it takes."""
import time
from pgload import *
name = "scifact"; runs, qrels, asked = setup(name)
SQL = (pathlib.Path(__file__).parent / "hybrid.sql").read_text().replace("docs", name).replace("$1", "%(v)s").replace("$2", "%(q)s")
qs = list(asked)[:200]; qv = embed([PREFIX + asked[q] for q in qs]); vec = {}; ms = []; out = {}
for q, v in zip(qs, qv):
    s = "[" + ",".join(f"{x:.6f}" for x in v) + "]"; t = time.perf_counter(); out[q] = [r[0] for r in db.execute(SQL, {"v": s, "q": asked[q]})]; ms.append((time.perf_counter() - t) * 1000)
    vec[q] = [r[0] for r in db.execute(f"select id from {name} order by embedding <=> %s::vector limit 100", [s])]
word = keyword(name, {q: asked[q] for q in qs}, rank="ts_rank(search, query, 1)"); py = rrf(vec, word)
print(f"same top 10 as Python: {np.mean([out[q] == py[q][:10] for q in qs]):.0%}, same documents {np.mean([set(out[q]) == set(py[q][:10]) for q in qs]):.0%}; median {np.median(ms):.1f} ms, p95 {np.percentile(ms, 95):.1f} ms, {db.execute(f'select count(*) from {name}').fetchone()[0]} documents, exact vector search")
both = [len(set(runs["vector"][q][:10]) & set(runs["keyword"][q][:10])) for q in qrels]; print(f"top 10 of vector and BM25 share {np.mean(both):.1f} documents on average")
