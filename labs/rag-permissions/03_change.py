"""One group loses access to a folder, or a folder moves. How many rows change, how long it takes, and what is seen in between."""
from acl import *
f, n = db.execute("select folder_id, count(*) from documents group by 1 order by 2 desc limit 1").fetchone(); g = db.execute("select group_id from folder_groups where folder_id = %s limit 1", (f,)).fetchone()[0]; print(f"largest folder: {n} documents")
def timed(sql, *a): s = time.perf_counter(); c = db.execute(sql, a); return c.rowcount, (time.perf_counter() - s) * 1000
c, t = timed("delete from folder_groups where folder_id = %s and group_id = %s", f, g); print(f"rights in one place: {c} row, {t:.1f} ms")
print("passages that still carry the old right:", db.execute("select count(*) from chunks c join documents d on d.id = c.document_id where d.folder_id = %s and %s = any(c.groups)", (f, g)).fetchone()[0])
c, t = timed("update chunks set groups = array_remove(groups, %s) where document_id in (select id from documents where folder_id = %s)", g, f); print(f"copies on passages: {c} rows, {t:.1f} ms")
db.execute("insert into folder_groups values (%s, %s)", (f, g)); db.execute("update chunks set groups = groups || %s where document_id in (select id from documents where folder_id = %s)", (g, f)); c, t = timed("update chunks set groups = groups || 99"); print(f"a change for the whole company: {c} rows, {t:.0f} ms"); db.execute("update chunks set groups = array_remove(groups, 99)"); db.execute("vacuum analyze chunks")
