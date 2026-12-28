"""Replaces rows again and again, and measures what happens to an HNSW index.

Needs Postgres 18 with pgvector: DATABASE_URL=postgresql://... python 03_churn.py
"""
import os
import random
import time

import numpy as np
import psycopg

LIVE, ROUNDS, SHARE = 30000, 5, 0.4
passages, questions = np.load("data/passages.npy"), np.load("data/questions.npy")
rng = random.Random(1)
db = psycopg.connect(os.environ["DATABASE_URL"], autocommit=True)
schema = f"churn_{int(time.time())}"
db.execute(f"CREATE SCHEMA {schema}")
db.execute(f"SET search_path = {schema}, public")
db.execute("SET enable_seqscan = off")
db.execute("CREATE EXTENSION IF NOT EXISTS vector SCHEMA public")


def text(vector):
    """Writes a vector the way pgvector reads it."""
    return "[" + ",".join(f"{x:.6f}" for x in vector) + "]"


def create(table, ids):
    """Fills a table and builds the index at the end. Vacuum runs only when this script asks for it."""
    db.execute(f"CREATE TABLE {table} (id int PRIMARY KEY, passage int, embedding vector(384)) WITH (autovacuum_enabled = false)")
    with db.cursor().copy(f"COPY {table} FROM STDIN") as copy:
        for row, passage in enumerate(ids):
            copy.write_row((row, passage, text(passages[passage])))
    db.execute(f"CREATE INDEX {table}_hnsw ON {table} USING hnsw (embedding vector_cosine_ops)")
    db.execute(f"ANALYZE {table}")


def measure(label, table, live):
    """Compares the index with an exact search, and prints size, speed and quality."""
    live = np.array(live)
    exact = np.argsort(-(questions @ passages[live].T), axis=1)[:, :10]
    found, times, short = [], [], 0
    for repeat in range(2):  # The first round warms the cache.
        found, times, short = [], [], 0
        for question, best in zip(questions, exact):
            started = time.perf_counter()
            rows = db.execute(f"SELECT passage FROM {table} ORDER BY embedding <=> %s::vector LIMIT 10", (text(question),)).fetchall()
            times.append((time.perf_counter() - started) * 1000)
            found.append(len({row[0] for row in rows} & set(live[best].tolist())) / 10)
            short += len(rows) < 10
    size, dead = db.execute(f"SELECT pg_relation_size('{table}_hnsw') / 1e6, (SELECT n_dead_tup FROM pg_stat_all_tables WHERE relid = '{schema}.{table}'::regclass)").fetchone()
    print(f"{label:42} index {size:4.0f} MB  recall {np.mean(found):.3f}  median {np.median(times):.2f} ms  "
          f"fewer than 10 rows: {short / len(questions):.0%}", flush=True)


def replace(table, live, spare):
    """Gives a share of the rows a new passage, as an update of the source would."""
    chosen = rng.sample(range(LIVE), int(LIVE * SHARE))
    rng.shuffle(spare)
    with db.transaction(), db.cursor() as cursor:
        params = []
        for row in chosen:
            new = spare.pop()
            spare.insert(0, live[row])
            live[row] = new
            params.append((new, text(passages[new]), row))
        cursor.executemany(f"UPDATE {table} SET passage = %s, embedding = %s::vector WHERE id = %s", params)


def timed(label, sql):
    """Runs one command and prints how long it took."""
    started = time.perf_counter()
    db.execute(sql)
    print(f"  {label}: {time.perf_counter() - started:.1f} s", flush=True)


order = list(range(len(passages)))
rng.shuffle(order)
live, spare = order[:LIVE], order[LIVE:]
start = list(live)
print("Without vacuum")
create("never", live)
measure("fresh index", "never", live)
for number in range(1, ROUNDS + 1):
    replace("never", live, spare)
    measure(f"after replacing {number * SHARE:.0%} of the rows", "never", live)
timed("VACUUM", "VACUUM never")
measure("after one VACUUM at the end", "never", live)
timed("REINDEX CONCURRENTLY", "REINDEX INDEX CONCURRENTLY never_hnsw")
measure("after REINDEX", "never", live)

print("\nVacuum after every round")
live, spare = start, order[LIVE:]
create("regular", live)
measure("fresh index", "regular", live)
for number in range(1, ROUNDS + 1):
    replace("regular", live, spare)
    timed("VACUUM", "VACUUM regular")
    measure(f"after replacing {number * SHARE:.0%} of the rows", "regular", live)

print("\nOne topic is replaced: the 100 nearest passages of 30 questions")
live, spare = list(order[:LIVE]), order[LIVE:]
create("topic", live)
nearest = np.argsort(-(questions[:30] @ passages[np.array(live)].T), axis=1)[:, :100]


def rows_found(label):
    """Counts the rows that the index returns for the 30 questions when it is asked for ten."""
    counts = [len(db.execute("SELECT id FROM topic ORDER BY embedding <=> %s::vector LIMIT 10", (text(q),)).fetchall()) for q in questions[:30]]
    print(f"{label:42} rows found: {np.mean(counts):.1f} on average, lowest {min(counts)}", flush=True)


db.execute("SET hnsw.iterative_scan = off")  # The default before pgvector 1.0.
rows_found("before")
chosen = sorted(set(nearest.ravel().tolist()))
other = psycopg.connect(os.environ["DATABASE_URL"])  # A report that was opened and not closed.
other.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ")
other.execute("SELECT count(*) FROM pg_class")
with db.transaction(), db.cursor() as cursor:
    cursor.executemany("UPDATE topic SET passage = %s, embedding = %s::vector WHERE id = %s",
                       [(spare[i], text(passages[spare[i]]), row) for i, row in enumerate(chosen)])
rows_found(f"{len(chosen)} rows replaced, no vacuum")
db.execute("SET hnsw.iterative_scan = strict_order")
rows_found("the same with iterative scan")
db.execute("SET hnsw.iterative_scan = off")
timed("VACUUM", "VACUUM topic")
rows_found("VACUUM while the report is open")
other.rollback()
timed("VACUUM", "VACUUM topic")
rows_found("VACUUM after the report has ended")
