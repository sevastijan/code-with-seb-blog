"""Fills a second vector column in small steps while the text changes, and checks that no old vector survives."""
import hashlib, os
import psycopg
DB = os.environ.get("LAB_PG", "postgresql://postgres:lab@127.0.0.1:5439/postgres")
db, app = psycopg.connect(DB, autocommit=True), psycopg.connect(DB, autocommit=True)
fake = lambda text: "[" + ",".join(str(b / 255) for b in hashlib.sha256(text.encode()).digest()[:8]) + "]"
db.execute("create extension if not exists vector"); db.execute("drop table if exists pages"); db.execute("create table pages (id int primary key, body text, embedding vector(8))")
with db.cursor() as c: c.executemany("insert into pages values (%s, %s, '[1,1,1,1,1,1,1,1]')", [(i, f"text {i}") for i in range(1000)])
db.execute("alter table pages add column embedding_v2 vector(8)")


def step(size=100, during=lambda: None):
    rows = db.execute("select id, body from pages where embedding_v2 is null order by id limit %s", [size]).fetchall()
    vectors = [fake(body) for _, body in rows]
    during()
    with db.cursor() as c: c.executemany("update pages set embedding_v2 = %s where id = %s and body = %s", [(v, i, b) for (i, b), v in zip(rows, vectors)])
    return len(rows)


edit = lambda i: app.execute("update pages set body = 'changed', embedding = null, embedding_v2 = null where id = %s", [i])
step(during=lambda: edit(5)); assert db.execute("select embedding_v2 from pages where id = 5").fetchone()[0] is None
step(); edit(20); steps = 2
while step(): steps += 1
wrong = sum(1 for body, v in db.execute("select body, embedding_v2::text from pages") if [round(float(x), 4) for x in v[1:-1].split(",")] != [round(float(x), 4) for x in fake(body)[1:-1].split(",")])
assert wrong == 0; print(f"1,000 rows in {steps} steps, 2 texts changed on the way, rows with an old vector: {wrong}")
