"""8,816 real documents in 200 folders. Folders follow the topic, like in a company. 300 people in 40 groups."""
from acl import *
t1, t2 = dataset("scifact")[1], dataset("nfcorpus")[1]; d1, d2 = embed("bge", t1, "doc"), embed("bge", t2, "doc"); texts, v = t1 + t2, np.vstack([d1, d2]); r = np.random.default_rng(1); c = v[r.choice(len(v), 200, replace=False)]
for _ in range(8): a = np.argmax(v @ c.T, 1); c = np.stack([v[a == k].mean(0) if (a == k).any() else c[k] for k in range(200)]); c /= np.linalg.norm(c, axis=1, keepdims=True)
db.execute("drop schema if exists acl cascade; create schema acl; set search_path to acl, public")
db.execute("""create table folders (id int primary key); create table documents (id int primary key, folder_id int not null references folders); create table folder_groups (folder_id int references folders, group_id int, primary key (group_id, folder_id)); create table members (user_id int, group_id int, primary key (user_id, group_id));
create table chunks (id int primary key, document_id int not null references documents, content text not null, embedding halfvec(384) not null, groups int[] not null default '{}')""")
cur = db.cursor(); cur.executemany("insert into folders values (%s)", [(i,) for i in range(200)]); cur.executemany("insert into documents values (%s,%s)", [(i, int(f)) for i, f in enumerate(a)])
links = {(int(f), int(g)) for f in range(200) for g in r.choice(40, r.integers(1, 4), replace=False)}; cur.executemany("insert into folder_groups values (%s,%s)", sorted(links)); cur.executemany("insert into members values (%s,%s)", sorted({(u, int(g)) for u in range(300) for g in r.choice(40, r.integers(1, 6), replace=False)}))
assert len(texts) == len(v)
with cur.copy("copy chunks (id, document_id, content, embedding) from stdin") as cp:
    for i, (t, e) in enumerate(zip(texts, v)): cp.write_row((i, i, t.replace("\x00", ""), "[" + ",".join(f"{x:.5f}" for x in e) + "]"))
cur.execute("update chunks c set groups = (select coalesce(array_agg(group_id order by group_id), '{}') from folder_groups fg join documents d using (folder_id) where d.id = c.document_id)"); cur.execute("set maintenance_work_mem = '400MB'; set max_parallel_maintenance_workers = 0")
cur.execute("create index chunks_vec on chunks using hnsw (embedding halfvec_cosine_ops); create index chunks_groups on chunks using gin (groups); create index on documents (folder_id); create index on chunks (document_id)"); cur.execute("analyze"); print(cur.execute("select count(*) from chunks").fetchone(), "share visible per user:", np.percentile(shares(), [10, 50, 90]).round(3))
