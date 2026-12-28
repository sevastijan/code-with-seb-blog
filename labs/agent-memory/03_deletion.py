"""A slow job writes a fact after the user has deleted everything. First without, then with a version number."""
import sqlite3
def shop():
    db = sqlite3.connect(":memory:"); db.executescript("CREATE TABLE users (id TEXT PRIMARY KEY, memory_version INTEGER NOT NULL DEFAULT 1); CREATE TABLE facts (user_id TEXT, key TEXT, value TEXT, source TEXT, PRIMARY KEY (user_id, key)); INSERT INTO users (id) VALUES ('u1')"); return db
version = lambda db: db.execute("SELECT memory_version FROM users WHERE id = 'u1'").fetchone()[0]
count = lambda db: db.execute("SELECT count(*) FROM facts WHERE user_id = 'u1'").fetchone()[0]
def forget(db):
    with db: db.execute("UPDATE users SET memory_version = memory_version + 1 WHERE id = 'u1'"); db.execute("DELETE FROM facts WHERE user_id = 'u1'")
def save_plain(db, key, value, source):
    with db: db.execute("INSERT INTO facts VALUES ('u1', ?, ?, ?) ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value, source = excluded.source", (key, value, source))
def save(db, key, value, source, seen):
    with db: return db.execute("INSERT INTO facts SELECT id, ?, ?, ? FROM users WHERE id = 'u1' AND memory_version = ? ON CONFLICT (user_id, key) DO UPDATE SET value = excluded.value, source = excluded.source", (key, value, source, seen)).rowcount
db = shop(); save_plain(db, "city", "Krakow", "m1"); forget(db); save_plain(db, "diet", "no meat", "m2"); print("without a version: facts after the deletion", count(db)); assert count(db) == 1
db = shop(); seen = version(db); assert save(db, "city", "Krakow", "m1", seen) == 1; forget(db); late = save(db, "diet", "no meat", "m2", seen); print("with a version: rows written by the late job", late, "facts after the deletion", count(db)); assert late == 0 and count(db) == 0
assert save(db, "city", "Gdansk", "m9", version(db)) == 1 and save(db, "city", "Sopot", "m10", version(db)) == 1 and count(db) == 1; print("one row per key after a change:", db.execute("SELECT key, value, source FROM facts").fetchall())
