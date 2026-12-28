"""Ask for 10 passages that this person may see. After the search, or inside it."""
from acl import *
_, _, _, q, _ = vectors("bge", "scifact"); r = np.random.default_rng(2); ask = [(vec(q[i]), int(r.integers(300))) for i in range(200)]
exact = []; db.execute("set enable_indexscan = off")
for e, u in ask: exact.append([x[0] for x in db.execute(f"select id from chunks where document_id in ({ALLOWED}) order by embedding <=> %(e)s::halfvec limit 10", {"e": e, "user": u})])
db.execute("set enable_indexscan = on"); groups = {u: [x[0] for x in db.execute("select group_id from members where user_id = %s", (u,))] for _, u in ask}
def test(label, sql, setting="off"):
    db.execute(f"set hnsw.iterative_scan = {setting}"); n, rec, t = [], [], []
    for (e, u), want in zip(ask, exact): s = time.perf_counter(); got = [x[0] for x in db.execute(sql, {"e": e, "user": u, "groups": groups[u]})]; t.append((time.perf_counter() - s) * 1000); n.append(len(got)); rec.append(len(set(got) & set(want)) / len(want))
    print(f"  {label:44} passages {np.mean(n):4.1f}, nothing for {np.mean(np.array(n) == 0):4.0%}, recall {np.mean(rec):.2f}, median {np.median(t):5.1f} ms, p95 {np.percentile(t, 95):5.1f} ms", flush=True)
test("search 10, then remove forbidden", f"select id from (select id, document_id from chunks order by embedding <=> %(e)s::halfvec limit 10) x where document_id in ({ALLOWED})")
test("search 40, then remove forbidden", f"select id from (select id, document_id from chunks order by embedding <=> %(e)s::halfvec limit 40) x where document_id in ({ALLOWED}) limit 10")
A = "select id from chunks where groups && %(groups)s::int[] order by embedding <=> %(e)s::halfvec limit 10"; J = f"select id from chunks where document_id in ({ALLOWED}) order by embedding <=> %(e)s::halfvec limit 10"
for s in ("off", "strict_order"): test(f"groups on the passage, iterative scan {s}", A, s); test(f"join through folders, iterative scan {s}", J, s)
test("allowed passages first, then exact order", "with a as materialized (select id, embedding from chunks where groups && %(groups)s::int[]) select id from a order by embedding <=> %(e)s::halfvec limit 10")
M = f"with a as materialized (select id, embedding from chunks where document_id in ({ALLOWED})) select id from a order by embedding <=> %(e)s::halfvec limit 10"
test("join, allowed passages first, then exact", M); db.execute("set hnsw.max_scan_tuples = 100000"); test("join, iterative scan strict, no early stop", J, "strict_order"); db.execute("reset hnsw.max_scan_tuples")
