from pgload import *
print(db.execute("select version()").fetchone()[0][:20], db.execute("select extversion from pg_available_extensions a join pg_extension e on e.extname=a.name where name='vector'").fetchall() or "")
for name in ("scifact", "nfcorpus"):
    runs, qrels, asked = setup(name); print(name)
    report("vector", runs["vector"], qrels); report("BM25 (Python)", runs["keyword"], qrels)
    report("Postgres, all words", keyword(name, asked, AND), qrels)
    for r in ("ts_rank(search, query)", "ts_rank_cd(search, query)", "ts_rank(search, query, 1)", "ts_rank_cd(search, query, 1)", "ts_rank_cd(search, query, 32)"): report("any word, " + r.replace("(search, query", "(").replace("(, ", "("), keyword(name, asked, rank=r), qrels)
