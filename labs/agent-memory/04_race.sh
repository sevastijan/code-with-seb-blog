#!/bin/bash
# A job writes a fact while the user deletes everything. Needs PostgreSQL in a container: PG=<name> bash 04_race.sh
q(){ docker exec -i "$PG" psql -U postgres -qAt -v ON_ERROR_STOP=1 "$@"; }
q -c "DROP SCHEMA IF EXISTS mem CASCADE; CREATE SCHEMA mem; CREATE TABLE mem.users(id text primary key, memory_version int not null default 1); CREATE TABLE mem.facts(user_id text, key text, value text, source text, saved_at timestamptz default now(), primary key(user_id,key));"
run(){ # label, lock clause, deletion order, isolation level of the deletion
 q -c "TRUNCATE mem.users, mem.facts; INSERT INTO mem.users VALUES('u1',1)"
 q -c "BEGIN" -c "INSERT INTO mem.facts(user_id,key,value,source) SELECT id,'diet','no meat','m2' FROM mem.users WHERE id='u1' AND memory_version=1 $2 ON CONFLICT(user_id,key) DO UPDATE SET value=excluded.value, saved_at=now()" -c "SELECT pg_sleep(1.5)" -c "COMMIT" >/dev/null &
 sleep 0.6
 A="UPDATE mem.users SET memory_version=memory_version+1 WHERE id='u1'"; B="DELETE FROM mem.facts WHERE user_id='u1'"
 if [ $3 = version ]; then q -c "BEGIN ISOLATION LEVEL ${4:-READ COMMITTED}" -c "$A" -c "$B" -c COMMIT; else q -c BEGIN -c "$B" -c "$A" -c COMMIT; fi
 wait; echo "$1: facts left $(q -c 'SELECT count(*) FROM mem.facts')"
}
run "no lock, version first" "" version; run "FOR SHARE, facts first" "FOR SHARE" facts; run "FOR SHARE, version first" "FOR SHARE" version; run "FOR SHARE, version first, repeatable read" "FOR SHARE" version "REPEATABLE READ"
q -c "DROP SCHEMA mem CASCADE"
