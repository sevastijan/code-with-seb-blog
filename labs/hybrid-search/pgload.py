"""Loads the BEIR sets into Postgres with a text search column and vectors, and runs ranked queries."""
import json, os, pathlib, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "retrieval-metrics"))
import numpy as np, psycopg
from data import ROOT, PREFIX, embed, bm25, load
from metrics import *
db = psycopg.connect(os.environ.get("LAB_PG", "postgresql://postgres:lab@127.0.0.1:5439/postgres"), autocommit=True)


def setup(name):
    docs = [json.loads(l) for l in open(ROOT / name / "corpus.jsonl")]; texts = [f"{d['title']}\n{d['text']}" for d in docs]
    if not db.execute("select to_regclass(%s)", [name]).fetchone()[0]:
        db.execute("create extension if not exists vector")
        db.execute(f"create table {name} (id text primary key, body text, embedding vector(384), search tsvector generated always as (to_tsvector('english', body)) stored)")
        v = embed(texts)
        with db.cursor().copy(f"copy {name} (id, body, embedding) from stdin") as c:
            for d, t, e in zip(docs, texts, v): c.write_row((d["_id"], t.replace("\0", ""), "[" + ",".join(f"{x:.6f}" for x in e) + "]"))
        db.execute(f"create index on {name} using gin (search)"); db.execute(f"analyze {name}")
    runs, qrels = load(name); asked = {q["_id"]: q["text"] for q in map(json.loads, open(ROOT / name / "queries.jsonl")) if q["_id"] in qrels}
    return runs, qrels, asked


OR = "nullif(replace(plainto_tsquery('english', %(q)s)::text, '&', '|'), '')::tsquery"
AND = "websearch_to_tsquery('english', %(q)s)"


def keyword(name, asked, query=OR, rank="ts_rank_cd(search, query)", depth=100):
    sql = f"select id from {name}, (select {query} as query) q where search @@ query order by {rank} desc, id limit {depth}"
    return {q: [r[0] for r in db.execute(sql, {"q": t})] for q, t in asked.items()}


def rrf(*runs, k=60, weights=None, depth=100):
    out = {}
    for q in runs[0]:
        s = {}
        for w, run in zip(weights or [1] * len(runs), runs):
            for rank, d in enumerate(run[q][:depth], 1): s[d] = s.get(d, 0) + w / (k + rank)
        out[q] = sorted(s, key=lambda d: (-s[d], d))
    return out


def report(label, run, qrels):
    m = lambda f: np.mean([f(run[q], qrels[q]) for q in qrels])
    print(f"  {label:34} nDCG@10 {m(lambda r, q: ndcg(r, q, 10)):.3f}  recall@10 {m(lambda r, q: recall(r, q, 10)):.3f}  recall@100 {m(lambda r, q: recall(r, q, 100)):.3f}  no result {np.mean([not run[q] for q in qrels]):4.0%}", flush=True)


def paired(a, b, qrels, seed=1):
    d = np.array([ndcg(b[q], qrels[q], 10) - ndcg(a[q], qrels[q], 10) for q in qrels]); r = np.random.default_rng(seed); s = d[r.integers(0, len(d), (10000, len(d)))].mean(1)
    return f"{d.mean():+.3f} [{np.percentile(s, 2.5):+.3f},{np.percentile(s, 97.5):+.3f}] better {np.sum(d > 1e-9)} worse {np.sum(d < -1e-9)}"
