"""The same codes, written the way people type them. Uses the table from 03_codes.py. A second column stores codes without separators."""
import re
from pgload import *
rows = db.execute("select id, body from codes order by id::int").fetchall(); docs = [b for _, b in rows]; dv = embed(docs); code = {i: re.search(r"[A-Z]{2}-\d+", b).group() for i, b in rows}; pick = [i for i, _ in rows][::7]
db.execute("alter table codes add column if not exists codes text[]"); db.execute(r"update codes set codes = array(select lower(regexp_replace(m[1], '[^A-Za-z0-9]', '', 'g')) from regexp_matches(body, '\m([A-Za-z]{2}[- ]?\d{3,4})\M', 'g') m)")
for label, write in {"AB-1234": lambda c: c, "AB1234": lambda c: c.replace("-", ""), "ab 1234": lambda c: c.replace("-", " ").lower()}.items():
    asked = {i: f"How do I fix {write(code[i])}?" for i in pick}; qv = embed([PREFIX + t for t in asked.values()]); o = np.argsort(-(qv @ dv.T), axis=1, kind="stable")[:, :5]; pg = keyword("codes", asked, rank="ts_rank(search, query, 1)")
    norm = {i: [r[0] for r in db.execute(r"select id from codes where codes && array(select lower(regexp_replace(m[1], '[^A-Za-z0-9]', '', 'g')) from regexp_matches(%s, '\m([A-Za-z]{2}[- ]?\d{3,4})\M', 'g') m)", [t])] for i, t in asked.items()}
    print(f"  typed as {label:8} first place: vector {np.mean([rows[o[n][0]][0] == i for n, i in enumerate(asked)]):4.0%}  Postgres words {np.mean([pg[i][:1] == [i] for i in asked]):4.0%}  code column {np.mean([norm[i] == [i] for i in asked]):4.0%}")
