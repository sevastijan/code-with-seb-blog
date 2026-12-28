"""Exact identifiers: 2,000 invented manual entries that differ mostly in their code. 300 questions name one code."""
import random
from pgload import *
r = random.Random(7); parts = ["fan motor", "pressure sensor", "drain pump", "control board", "door switch", "heating element"]; faults = ["does not start", "reports a wrong value", "stops after a few minutes", "loses its connection", "gets too hot"]; fixes = ["check the cable and the plug", "replace the part", "clean the contacts", "update the firmware", "measure the voltage"]
codes = []
while len(codes) < 2000:
    c = f"{r.choice('ABCDEFGHKLMNPRSTUVWX')}{r.choice('ABCDEFGHKLMNPRSTUVWX')}-{r.randint(100, 9999)}"
    if c not in codes: codes.append(c)
docs = [f"Error {c}. The {r.choice(parts)} {r.choice(faults)}. To fix it, {r.choice(fixes)}." for c in codes]
pick = r.sample(range(2000), 300); asked = {str(i): r.choice(["What does error {} mean?", "How do I fix {}?", "My machine shows {}, what should I do?"]).format(codes[i]) for i in pick}; qrels = {str(i): {str(i): 1} for i in pick}
db.execute("drop table if exists codes"); db.execute("create table codes (id text primary key, body text, search tsvector generated always as (to_tsvector('english', body)) stored)")
with db.cursor() as c: c.executemany("insert into codes values (%s, %s)", [(str(i), d) for i, d in enumerate(docs)])
dv = embed(docs); qv = embed([PREFIX + t for t in asked.values()]); order = np.argsort(-(qv @ dv.T), axis=1, kind="stable")[:, :100]
vec = {q: [str(i) for i in order[n]] for n, q in enumerate(asked)}; b = bm25(docs, list(asked.values())); o = np.argsort(-b, axis=1, kind="stable")[:, :100]; bm = {q: [str(i) for i in o[n]] for n, q in enumerate(asked)}
pg = keyword("codes", asked, rank="ts_rank(search, query, 1)"); strict = keyword("codes", asked, AND)
first = lambda run: np.mean([run[q][:1] == [q] for q in asked]); top = lambda run, k: np.mean([q in run[q][:k] for q in asked])
for label, run in {"vector": vec, "BM25": bm, "Postgres any word": pg, "Postgres all words": strict, "RRF vector + BM25": rrf(vec, bm), "RRF vector + Postgres any": rrf(vec, pg), "RRF, 10 candidates each": rrf(vec, pg, depth=10)}.items(): print(f"  {label:28} first place {first(run):4.0%}  top 5 {top(run, 5):4.0%}  top 10 {top(run, 10):4.0%}")
for t in ("AB-1234", "AB1234", "ab 1234", "E7", "v2.1.0", "order_id", "user@example.com"): print(" ", t.ljust(18), db.execute("select to_tsvector('english', %s)::text", [t]).fetchone()[0])
