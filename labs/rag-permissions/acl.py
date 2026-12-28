import os, sys, pathlib, time, numpy as np, psycopg
sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "embeddings")); sys.path.insert(0, str(pathlib.Path(__file__).parent.parent / "emb"))
from common import *
db = psycopg.connect(os.environ.get("DATABASE_URL", "postgresql://postgres:lab@127.0.0.1:5439/postgres"), autocommit=True, prepare_threshold=None); db.execute("set search_path to acl, public")
vec = lambda e: "[" + ",".join(f"{x:.5f}" for x in e) + "]"
ALLOWED = "select d.id from documents d join folder_groups fg using (folder_id) join members m using (group_id) where m.user_id = %(user)s"
shares = lambda: [x[0] for x in db.execute("select count(distinct c.id)::float / (select count(*) from chunks) from members m join chunks c on m.group_id = any(c.groups) group by user_id")]
